// Server Mode Kelas: satu port (default 8787) untuk API, SSE, dan klien hasil build.
// Jalankan: npm run kelas  (build klien + server)  atau  npm run kelas:dev  (watch + Vite).
import { execFile } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { createPool, hasPgEnv } from './db';
import { FunnelWatch, parseFunnelStatus } from './funnel';
import { migrate } from './migrate';
import { KelasStore } from './store';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 8787);
const DEV = process.argv.includes('--dev');

const TAILSCALE_BINS = ['tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale'];

/** Cari URL Funnel yang sedang aktif (https://nama-mesin.tailnet.ts.net), atau null. */
function detectFunnelUrl(): Promise<string | null> {
  const tryBin = (i: number): Promise<string | null> =>
    new Promise((resolve) => {
      if (i >= TAILSCALE_BINS.length) return resolve(null);
      execFile(TAILSCALE_BINS[i], ['funnel', 'status', '--json'], { timeout: 4000 }, (err, stdout) => {
        if (err) return resolve(tryBin(i + 1));
        resolve(parseFunnelStatus(stdout, PORT));
      });
    });
  return tryBin(0);
}

function lanUrl(): string | null {
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) return `http://${a.address}:${PORT}`;
    }
  }
  return null;
}

async function main() {
  if (!hasPgEnv()) {
    console.error('[kelas] env PGHOST/PGUSER/PGDATABASE belum ada. Pastikan .env.local berisi koneksi Supabase (lihat README).');
    process.exit(1);
  }
  // Layar /bandar hanya menerima 6–12 angka; PIN lain tidak akan pernah bisa diketik di sana.
  const envPin = (process.env.HOST_PIN ?? '').trim();
  const envPinUsable = /^\d{6,12}$/.test(envPin);
  if (envPin && !envPinUsable) {
    console.warn('[kelas] PERINGATAN: PIN bandar di .env.local bukan 6–12 angka; layar bandar tidak akan bisa menerimanya. Jalankan: npm run pin');
  }
  const pool = createPool();
  await migrate(pool, (s) => console.log(s));
  const store = new KelasStore(pool);
  const room = await store.ensureKelasRoom();

  const hostPin = envPin || String(randomInt(0, 1_000_000)).padStart(6, '0');
  let funnelUrl: string | null = process.env.PUBLIC_URL?.trim() || null;
  const fixedUrl = Boolean(funnelUrl);
  const lan = lanUrl();

  const distDir = DEV ? null : join(ROOT, 'dist');
  if (!DEV && !existsSync(join(ROOT, 'dist', 'index.html'))) {
    console.warn('[kelas] dist/ belum ada. Jalankan `npm run build` dulu (atau pakai `npm run kelas`).');
  }

  const { app, hub } = createApp({
    store,
    hostPin,
    roomId: room.id,
    distDir,
    publicUrl: () => funnelUrl ?? lan,
  });

  if (!fixedUrl) {
    const watch = new FunnelWatch(funnelUrl);
    const refresh = async () => {
      const u = watch.next(await detectFunnelUrl());
      if (u === funnelUrl) return;
      funnelUrl = u;
      if (u) console.log(`[kelas] Funnel aktif: ${u}/main`);
      else console.log(`[kelas] Funnel tidak aktif lagi; URL pemain kembali ke ${lan ?? `http://localhost:${PORT}`}/main. Jalankan scripts/funnel.sh`);
      // QR dan URL join di layar bandar ikut berganti sekarang, bukan menunggu kejadian meja berikutnya.
      await hub.flushAllHosts();
    };
    await refresh();
    setInterval(refresh, 30_000).unref();
  }

  const server = serve({ fetch: app.fetch, port: PORT, hostname: '0.0.0.0' }, () => {
    const base = `http://localhost:${PORT}`;
    console.log('');
    console.log('  PeluangSTK · Mode Kelas');
    console.log(`  Layar bandar : ${DEV ? `http://localhost:${process.env.VITE_PORT ?? 5173}` : base}/bandar`);
    // PIN dari HOST_PIN tidak dicetak (log terminal bisa terlihat di proyektor atau tersimpan).
    console.log(`  PIN bandar   : ${envPin ? (envPinUsable ? '(dari HOST_PIN)' : '(dari HOST_PIN, BUKAN 6–12 angka: jalankan npm run pin)') : `${hostPin} (acak, berubah tiap server dinyalakan)`}`);
    console.log(`  Kode meja    : ${room.code}`);
    console.log(`  URL pemain   : ${(funnelUrl ?? lan ?? base)}/main?meja=${room.code}${funnelUrl ? '' : '  (Funnel belum aktif: jalankan scripts/funnel.sh)'}`);
    console.log('');
  });

  // Ctrl+C di `npm start` bisa datang dua kali (dari terminal dan dari skripnya); cukup sekali.
  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    console.log('\n[kelas] mematikan server...');
    hub.close();
    server.close();
    pool.end().finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => {
  console.error('[kelas] gagal start:', (e as Error).message);
  process.exit(1);
});
