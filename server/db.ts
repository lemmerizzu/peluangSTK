// Koneksi Postgres (Supabase self-hosted) lewat env PG* (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE).
// Semua tabel ada di schema `peluang`; query selalu menulis nama schema secara eksplisit.
import pg from 'pg';

// bigint (int8) dan count(*) dikembalikan sebagai number. Aman: uang di sini jauh di bawah 2^53.
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));

export type Db = pg.Pool;
export type Tx = pg.PoolClient;

export function hasPgEnv(): boolean {
  return Boolean(process.env.PGHOST && process.env.PGUSER && process.env.PGDATABASE);
}

export function createPool(max = Number(process.env.PG_POOL_MAX ?? 10)): pg.Pool {
  const pool = new pg.Pool({
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    application_name: 'peluang-kelas',
  });
  pool.on('error', (e) => console.error('[db] koneksi idle error:', e.message));
  return pool;
}

/** Jalankan fn di dalam satu transaksi. Rollback kalau fn melempar error. */
export async function withTx<T>(pool: pg.Pool, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const out = await fn(client);
    await client.query('commit');
    return out;
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
