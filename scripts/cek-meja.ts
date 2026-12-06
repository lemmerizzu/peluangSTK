// Cek pembukuan meja kelas yang sedang aktif (atau semua meja dengan --semua).
// Pakai: npm run kelas:cek
import { createPool, hasPgEnv } from '../server/db';
import { checkConsistency } from '../server/consistency';

if (!hasPgEnv()) {
  console.error('[cek] env PG* belum ada (.env.local)');
  process.exit(1);
}
const pool = createPool(2);
const all = process.argv.includes('--semua');
const rooms = (
  await pool.query<{ id: string; code: string; kind: string }>(
    all ? 'select id, code, kind from peluang.rooms order by created_at' : `select id, code, kind from peluang.rooms where kind = 'kelas' order by created_at desc limit 1`,
  )
).rows;
let bad = 0;
for (const r of rooms) {
  const c = await checkConsistency(pool, r.id);
  if (!c.ok) bad++;
  console.log(
    `[cek] meja ${r.code} (${r.kind}): saldo ${c.balanceTotal} + laba bandar ${c.houseProfit} + pot ${c.pot} = ${c.lhs} | modal ${c.startTotal} + bonus ${c.bonusTotal} + isi saldo ${c.topupTotal} = ${c.rhs} → ${c.ok ? 'COCOK' : 'TIDAK COCOK'}`,
  );
  if (c.removedPlayers > 0) {
    console.log(`[cek]   termasuk ${c.removedPlayers} pemain dikeluarkan: saldo dibawa keluar ${c.removedBalance}, modal + bonus + isi saldo ${c.removedFunded}`);
  }
  for (const x of c.checks) if (!x.ok) console.log(`[cek]   gagal: ${x.name}`);
}
if (rooms.length === 0) console.log('[cek] belum ada meja');
await pool.end();
process.exit(bad ? 1 : 0);
