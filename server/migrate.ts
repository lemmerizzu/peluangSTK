// Migrasi SQL berurutan dari db/migrations/NNN_nama.sql ke schema `peluang`.
// Idempoten: tiap file yang sudah jalan dicatat di peluang.schema_migrations dan dilewati.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { createPool, hasPgEnv } from './db';

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');

export async function migrate(pool: pg.Pool, log: (s: string) => void = console.log): Promise<string[]> {
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    // Kunci advisory supaya dua proses tidak migrasi bersamaan.
    await client.query(`select pg_advisory_lock(hashtext('peluang.migrate'))`);
    await client.query('create schema if not exists peluang');
    await client.query('revoke all on schema peluang from public');
    await client.query(`create table if not exists peluang.schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )`);
    const done = new Set(
      (await client.query<{ name: string }>('select name from peluang.schema_migrations')).rows.map((r) => r.name),
    );
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
    for (const f of files) {
      if (done.has(f)) continue;
      const sql = await readFile(join(MIGRATIONS_DIR, f), 'utf8');
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query('insert into peluang.schema_migrations (name) values ($1)', [f]);
        await client.query('commit');
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw new Error(`migrasi ${f} gagal: ${(e as Error).message}`);
      }
      applied.push(f);
      log(`[migrate] ${f} diterapkan`);
    }
    if (applied.length === 0) log('[migrate] skema peluang sudah terbaru');
    return applied;
  } finally {
    await client.query(`select pg_advisory_unlock(hashtext('peluang.migrate'))`).catch(() => {});
    client.release();
  }
}

// Dijalankan langsung: npm run db:migrate
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!hasPgEnv()) {
    console.error('[migrate] env PGHOST/PGUSER/PGDATABASE belum ada. Isi .env.local dulu (lihat README).');
    process.exit(1);
  }
  const pool = createPool(1);
  migrate(pool)
    .then(() => pool.end())
    .catch(async (e) => {
      console.error(`[migrate] ${(e as Error).message}`);
      await pool.end();
      process.exit(1);
    });
}
