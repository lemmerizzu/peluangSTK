// Uji beban Mode Kelas: N pemain × M putaran paralel lewat API server yang sedang jalan.
// Pakai: npm run loadtest            (default 40 pemain × 50 putaran ke http://127.0.0.1:8787)
//        LOAD_PLAYERS=60 LOAD_SPINS=80 BASE_URL=http://127.0.0.1:8787 npm run loadtest
// Skrip membuat meja uji sendiri (kind = 'test') langsung di DB, lalu menghapusnya di akhir.
// Meja kelas yang sedang dipakai bandar tidak disentuh.
import { BETS, DEFAULT_RULES, type PlayerState, type SpinResponse } from '../src/kelas/protocol';
import { createPool, hasPgEnv } from '../server/db';
import { KelasStore } from '../server/store';
import { checkConsistency } from '../server/consistency';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8787';
const PLAYERS = Number(process.env.LOAD_PLAYERS ?? 40);
const SPINS = Number(process.env.LOAD_SPINS ?? 50);
const KEEP = process.argv.includes('--keep');

async function call<T>(path: string, body: unknown, token?: string): Promise<{ ok: boolean; status: number; data: T; ms: number }> {
  const t0 = performance.now();
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T;
  return { ok: res.ok, status: res.status, data, ms: performance.now() - t0 };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const q = (arr: number[], p: number) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};

async function main() {
  if (!hasPgEnv()) throw new Error('env PG* belum ada (.env.local)');
  const health = await fetch(`${BASE}/api/health`).catch(() => null);
  if (!health?.ok) throw new Error(`server tidak menjawab di ${BASE}. Jalankan dulu: npm run kelas:server`);

  const pool = createPool(4);
  const store = new KelasStore(pool);
  const room = await store.createRoom('test', { ...DEFAULT_RULES });
  console.log(`[load] meja uji ${room.code}: ${PLAYERS} pemain × ${SPINS} putaran ke ${BASE}`);

  try {
    // 1) semua pemain masuk bersamaan
    const joins = await Promise.all(
      Array.from({ length: PLAYERS }, (_, i) => call<{ token: string; player: PlayerState; error?: string }>('/api/join', { code: room.code, nickname: `beban${String(i + 1).padStart(2, '0')}` })),
    );
    const failedJoin = joins.filter((j) => !j.ok);
    if (failedJoin.length) throw new Error(`join gagal: ${failedJoin[0].status} ${JSON.stringify(failedJoin[0].data)}`);
    const tokens = joins.map((j) => j.data.token);

    // Atur pemenang jackpot rahasia ke pemain pertama supaya jalur pembayaran pot ikut teruji.
    await store.setRigged(room.id, joins[0].data.player.id);

    // 2) tiap pemain memutar SPINS kali, semua pemain paralel
    const lat: number[] = [];
    const errors = new Map<string, number>();
    let spinsDone = 0;
    let topups = 0;
    let jackpots = 0;
    const t0 = performance.now();
    await Promise.all(
      tokens.map(async (token, i) => {
        let bet: number = BETS[i % BETS.length];
        let balance = 200_000;
        for (let s = 0; s < SPINS; s++) {
          if (balance < bet) {
            const t = await call<{ player: PlayerState }>('/api/topup', { bet }, token);
            if (t.ok) {
              topups++;
              balance = t.data.player.balance;
            } else bet = BETS[0];
          }
          const r = await call<SpinResponse & { error?: string }>('/api/spin', { bet }, token);
          lat.push(r.ms);
          if (r.ok) {
            spinsDone++;
            balance = r.data.player.balance;
            if (r.data.jackpotWin > 0) jackpots++;
          } else {
            const k = `${r.status} ${r.data.error ?? ''}`;
            errors.set(k, (errors.get(k) ?? 0) + 1);
          }
          // Hormati batas 1 putaran / 250 ms per pemain. Seperti HP sungguhan, jeda dihitung
          // setelah jawaban diterima (HP baru boleh memutar lagi setelah animasi selesai).
          await sleep(260);
        }
      }),
    );
    const wall = (performance.now() - t0) / 1000;

    console.log(`[load] ${spinsDone} putaran sukses dalam ${wall.toFixed(1)} s (${(spinsDone / wall).toFixed(0)} putaran/detik), ${topups} isi saldo, ${jackpots} jackpot`);
    console.log(`[load] latensi /api/spin: p50 ${q(lat, 0.5).toFixed(1)} ms · p95 ${q(lat, 0.95).toFixed(1)} ms · p99 ${q(lat, 0.99).toFixed(1)} ms · maks ${Math.max(...lat).toFixed(1)} ms`);
    if (errors.size) for (const [k, n] of errors) console.log(`[load] error ${k}: ${n}×`);

    // 3) cek konsistensi saldo
    const c = await checkConsistency(pool, room.id);
    console.log(`[load] konsistensi: saldo pemain ${c.balanceTotal} + laba bandar ${c.houseProfit} + pot ${c.pot} = ${c.lhs}`);
    console.log(`[load]              modal ${c.startTotal} + bonus ${c.bonusTotal} + isi saldo ${c.topupTotal} = ${c.rhs}`);
    console.log(`[load] cek tambahan: ${c.checks.map((x) => `${x.name} ${x.ok ? 'OK' : 'GAGAL'}`).join(' · ')}`);
    const allOk = c.ok && errors.size === 0 && spinsDone === PLAYERS * SPINS;
    console.log(allOk ? '[load] LULUS' : '[load] GAGAL');
    if (!allOk) process.exitCode = 1;
  } finally {
    if (!KEEP) {
      await store.deleteRoom(room.id);
      console.log(`[load] meja uji ${room.code} dihapus`);
    }
    await pool.end();
  }
}

main().catch((e) => {
  console.error('[load]', (e as Error).message);
  process.exit(1);
});
