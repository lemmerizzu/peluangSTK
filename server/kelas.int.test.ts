// Test integrasi Mode Kelas terhadap Postgres sungguhan. Hanya jalan kalau env PG* ada:
//   npm run test:db
// Membuat meja uji sendiri (kind = 'test') dan menghapusnya di akhir.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, type MeResponse, type SpinResponse } from '../src/kelas/protocol';
import { mulberry32 } from '../src/lib/rng';
import { createApp } from './app';
import { checkConsistency } from './consistency';
import { createPool, hasPgEnv } from './db';
import { migrate } from './migrate';
import { KelasStore, type RoomRow } from './store';

const run = hasPgEnv() ? describe : describe.skip;

run('Mode Kelas dengan database', () => {
  const pool = hasPgEnv() ? createPool(4) : (null as never);
  const store = hasPgEnv() ? new KelasStore(pool) : (null as never);
  let room: RoomRow;

  beforeAll(async () => {
    await migrate(pool, () => {});
    room = await store.createRoom('test', { ...DEFAULT_RULES });
  });

  afterAll(async () => {
    if (room) await store.deleteRoom(room.id);
    const left = await pool.query('select count(*)::int as n from peluang.rooms where id = $1', [room?.id]);
    expect(left.rows[0].n).toBe(0);
    await pool.end();
  });

  it('join: bonus 100% dan syarat turnover ×10', async () => {
    const { player } = await store.join(room.code.toLowerCase(), 'uji_satu');
    expect(player.balance).toBe(200_000);
    expect(player.bonus_balance).toBe(100_000);
    expect(player.turnover_required).toBe(2_000_000);
  });

  it('join: nama unik per meja (tanpa beda huruf besar), nama ber-HTML ditolak, kode salah ditolak', async () => {
    await expect(store.join(room.code, 'UJI_SATU')).rejects.toMatchObject({ status: 409 });
    await expect(store.join(room.code, '<script>')).rejects.toMatchObject({ status: 400 });
    await expect(store.join(room.code, 'a')).rejects.toMatchObject({ status: 400 });
    await expect(store.join('0O1I', 'uji_dua')).rejects.toMatchObject({ status: 400 });
  });

  it('meja ditutup bandar: pemain baru ditolak', async () => {
    await store.updateRules(room.id, { joinOpen: false });
    await expect(store.join(room.code, 'telat')).rejects.toMatchObject({ status: 403 });
    await store.updateRules(room.id, { joinOpen: true });
  });

  it('putaran, mode pancing, isi saldo, tarik saldo terkunci, jackpot yang diatur, dan pembukuan cocok', async () => {
    const a = await store.join(room.code, 'pemain_a');
    const b = await store.join(room.code, 'pemain_b');
    const rng = mulberry32(42);

    // Mode pancing 5 putaran: putaran 1–5 BAIT, sesudahnya TIGHT.
    await store.updateRules(room.id, { mode: 'bait', baitSpins: 5 });
    for (let i = 0; i < 8; i++) await store.spin(b.token, 2000, rng);
    const modes = await pool.query<{ mode_used: string }>(
      'select mode_used from peluang.spins where player_id = $1 order by id',
      [b.player.id],
    );
    expect(modes.rows.map((r) => r.mode_used)).toEqual(['bait', 'bait', 'bait', 'bait', 'bait', 'tight', 'tight', 'tight']);

    // Jackpot diatur ke pemain A dengan peluang 1/1: A pasti kena, B tidak pernah.
    await store.updateRules(room.id, { riggedOdds: 1, mode: 'std' });
    await store.setRigged(room.id, a.player.id);
    for (let i = 0; i < 5; i++) await store.spin(b.token, 10000, rng);
    const potBefore = (await store.roomById(room.id))!.jackpot_pot;
    expect(potBefore).toBeGreaterThan(0);
    const hit: SpinResponse = await store.spin(a.token, 1000, rng);
    expect(hit.jackpotWin).toBe(potBefore + 10); // pot + 1% dari taruhan ini
    expect(hit.jackpotPot).toBe(0);
    const bJackpots = await pool.query<{ n: number }>(
      'select count(*)::int as n from peluang.spins where player_id = $1 and jackpot_win > 0',
      [b.player.id],
    );
    expect(bJackpots.rows[0].n).toBe(0);

    // Saldo tidak cukup → ditolak; isi saldo hanya saat saldo < taruhan yang dipilih (default Rp1.000).
    await expect(store.topup(a.token)).rejects.toMatchObject({ status: 409 });
    await pool.query('update peluang.players set balance = 500 where id = $1', [b.player.id]);
    await expect(store.spin(b.token, 1000, rng)).rejects.toMatchObject({ status: 409 });
    await expect(store.cashout(b.token)).rejects.toMatchObject({ status: 409 });
    const after = await pool.query<{ balance: number }>('select balance from peluang.players where id = $1', [b.player.id]);
    expect(after.rows[0].balance).toBe(500);
    const restored = await store.me(b.token);
    expect(restored.player.bankrupt).toBe(true);
    await pool.query('update peluang.players set balance = 1500 where id = $1', [b.player.id]);
    await expect(store.topup(b.token, 1000)).rejects.toMatchObject({ status: 409 });
    await expect(store.topup(b.token)).rejects.toMatchObject({ status: 409 });
    await pool.query('update peluang.players set balance = 500 where id = $1', [b.player.id]);
    const tp = await store.topup(b.token);
    expect(tp.debt).toBe(100_000);
    expect(tp.balance).toBe(100_500);

    // Bongkar: X-ray pemain A menyebut dia pemenang yang diatur; pemain B melihat nama A.
    await store.setRevealed(room.id, true);
    const meA = (await store.me(a.token)) as MeResponse;
    const meB = (await store.me(b.token)) as MeResponse;
    expect(meA.player.xray?.isRiggedWinner).toBe(true);
    expect(meB.room.secret?.riggedNickname).toBe('pemain_a');
    expect(meB.player.xray?.baitSpinsUsed).toBe(5);
    expect(meB.player.xray?.modeCounts).toEqual({ bait: 5, tight: 3, std: 5 });
    await expect(store.spin(a.token, 1000, rng)).rejects.toMatchObject({ status: 409 });
    await store.setRevealed(room.id, false);
  });

  it('pembukuan meja uji sendiri cocok setelah putaran paralel', async () => {
    const r2 = await store.createRoom('test', { ...DEFAULT_RULES, riggedOdds: 3 });
    try {
      const ps = await Promise.all(Array.from({ length: 6 }, (_, i) => store.join(r2.code, `paralel${i}`)));
      await store.setRigged(r2.id, ps[0].player.id);
      const rng = mulberry32(7);
      await Promise.all(
        ps.map(async (p) => {
          for (let i = 0; i < 15; i++) {
            try {
              await store.spin(p.token, 5000, rng);
            } catch {
              await store.topup(p.token);
            }
          }
        }),
      );
      const c = await checkConsistency(pool, r2.id);
      expect(c.lhs).toBe(c.rhs);
      expect(c.ok).toBe(true);
    } finally {
      await store.deleteRoom(r2.id);
    }
  });

  it('nama samaran dihitung per code point (sama dengan char_length di Postgres)', async () => {
    const twenty = 'u'.repeat(10) + '\u{1D400}'.repeat(10);
    const { player } = await store.join(room.code, twenty);
    expect(player.nickname).toBe(twenty);
    await expect(store.join(room.code, twenty + 'x')).rejects.toMatchObject({ status: 400 });
    await expect(store.join(room.code, '\u{1D400}')).rejects.toMatchObject({ status: 400 });
  });

  it('keluarkan pemain: data terhapus, pembukuan tetap cocok, pengaturan jackpot ke dia ikut lepas', async () => {
    const r2 = await store.createRoom('test', { ...DEFAULT_RULES });
    try {
      const ps = await Promise.all(Array.from({ length: 3 }, (_, i) => store.join(r2.code, `keluar${i}`)));
      const rng = mulberry32(11);
      for (const p of ps) for (let i = 0; i < 12; i++) await store.spin(p.token, 5000, rng);
      await store.setRigged(r2.id, ps[0].player.id);
      const before = await checkConsistency(pool, r2.id);
      const out = await store.kickPlayer(r2.id, ps[0].player.id);
      expect(out.nickname).toBe('keluar0');
      await expect(store.spin(ps[0].token, 1000, rng)).rejects.toMatchObject({ status: 401 });
      const room2 = (await store.roomById(r2.id))!;
      expect(room2.rigged_player_id).toBeNull();
      expect(room2.removed_players).toBe(1);
      const snap = (await store.hostSnapshot(r2.id, 'http://x/main', 97))!;
      expect(snap.players.map((p) => p.nickname)).not.toContain('keluar0');
      expect(snap.removedPlayers).toBe(1);
      expect(snap.houseProfit).toBe(before.houseProfit);
      await expect(store.kickPlayer(r2.id, ps[0].player.id)).rejects.toMatchObject({ status: 404 });
      for (let i = 0; i < 5; i++) await store.spin(ps[2].token, 2000, rng);
      const c = await checkConsistency(pool, r2.id);
      expect(c.checks.filter((x) => !x.ok)).toEqual([]);
      expect(c.lhs).toBe(c.rhs);
    } finally {
      await store.deleteRoom(r2.id);
    }
  });

  it('tidak ada deadlock: atur pemenang, keluarkan pemain, dan hapus meja bersamaan dengan putaran', async () => {
    const r2 = await store.createRoom('test', { ...DEFAULT_RULES, mode: 'std' });
    const errs: string[] = [];
    try {
      const ps = await Promise.all(Array.from({ length: 4 }, (_, i) => store.join(r2.code, `balapan${i}`)));
      const rng = mulberry32(5);
      let stop = false;
      const spinners = ps.map(async (p) => {
        while (!stop) {
          try {
            await store.spin(p.token, 1000, rng);
          } catch (e) {
            const st = (e as { status?: number }).status;
            if (st === 401) break;
            if (st !== 409) errs.push(String((e as { code?: string }).code ?? (e as Error).message));
            if (st === 409) await store.topup(p.token).catch(() => {});
          }
        }
      });
      for (let i = 0; i < 30; i++) await store.setRigged(r2.id, i % 2 ? null : ps[i % 4].player.id);
      await store.kickPlayer(r2.id, ps[3].player.id);
      await store.deleteRoom(r2.id);
      stop = true;
      await Promise.all(spinners);
    } finally {
      await store.deleteRoom(r2.id);
    }
    expect(errs).toEqual([]);
  });

  it('HTTP: rute join, me, spin, batas 250 ms, dan PIN bandar', async () => {
    const { app } = createApp({ store, hostPin: '135790', roomId: room.id, distDir: null, publicUrl: () => null });
    const j = await app.request('/api/join', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: room.code, nickname: 'lewat_http' }),
    });
    expect(j.status).toBe(200);
    const { token } = (await j.json()) as { token: string };
    const spin = () =>
      app.request('/api/spin', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ bet: 2000 }),
      });
    expect((await spin()).status).toBe(200);
    expect((await spin()).status).toBe(429);
    const bad = await app.request('/api/host/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: '000000' }) });
    expect(bad.status).toBe(401);
    const st = await app.request('/api/host/state');
    expect(st.status).toBe(401);
    const ok = await app.request('/api/host/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: '135790' }) });
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/HttpOnly/i);
    const auth = { cookie: cookie.split(';')[0], 'content-type': 'application/json' };
    const st2 = await app.request('/api/host/state', { headers: { cookie: cookie.split(';')[0] } });
    expect(st2.status).toBe(200);
    const snap = (await st2.json()) as { joinUrl: string };
    expect(snap.joinUrl).toMatch(new RegExp(`/main\\?meja=${room.code}$`));
    const rig = await app.request('/api/host/rig', { method: 'POST', headers: auth, body: JSON.stringify({ playerId: 'bukan-uuid' }) });
    expect(rig.status).toBe(400);
    const kick = await app.request('/api/host/kick', { method: 'POST', headers: auth, body: JSON.stringify({ playerId: 42 }) });
    expect(kick.status).toBe(400);
  });
});
