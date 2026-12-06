// Tunggu sampai Postgres (Supabase self-hosted) menerima koneksi.
// Pakai: npm run db:wait  (default maks. 10 menit, lapor progres tiap ~15 detik).
import pg from 'pg';

const deadline = Date.now() + Number(process.env.DB_WAIT_MS ?? 600_000);
let attempt = 0;
let lastReport = 0;
let lastErr = '';

async function tryOnce(): Promise<string | null> {
  const client = new pg.Client({ connectionTimeoutMillis: 5000 });
  client.on('error', () => {});
  try {
    await client.connect();
    const r = await client.query('select version() as v');
    return String(r.rows[0].v).split(' ').slice(0, 2).join(' ');
  } catch (e) {
    lastErr = (e as Error).message;
    return null;
  } finally {
    client.end().catch(() => {});
  }
}

for (;;) {
  attempt++;
  const v = await tryOnce();
  if (v) {
    console.log(`[db] siap (${v}) setelah ${attempt} percobaan`);
    process.exit(0);
  }
  if (Date.now() > deadline) {
    console.error(`[db] menyerah: database belum bisa dihubungi. Terakhir: ${lastErr}`);
    process.exit(1);
  }
  if (Date.now() - lastReport > 15_000) {
    console.log(`[db] belum siap (percobaan ${attempt}): ${lastErr}`);
    lastReport = Date.now();
  }
  await new Promise((r) => setTimeout(r, 3000));
}
