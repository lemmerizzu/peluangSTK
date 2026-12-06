// Rute HTTP Mode Kelas: API /api/*, SSE /api/stream, dan file hasil `vite build` (SPA).
import { existsSync } from 'node:fs';
import { serveStatic } from '@hono/node-server/serve-static';
import { getConnInfo } from '@hono/node-server/conninfo';
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { streamSSE } from 'hono/streaming';
import { MIN_SPIN_INTERVAL_MS, type RoomRules } from '../src/kelas/protocol';
import { cryptoRng, isUuid, newToken } from './game';
import { Hub, type SseClient } from './hub';
import { LoginLimiter, WindowLimiter, pinMatches, trustedClient, type ClientAddr } from './limits';
import { ApiError, KelasStore } from './store';

export interface AppOptions {
  store: KelasStore;
  hostPin: string;
  /** id meja kelas aktif saat server mulai */
  roomId: string;
  /** folder hasil vite build; null = tidak menyajikan file (mode dev, Vite yang menyajikan) */
  distDir: string | null;
  /** URL publik untuk dibagikan ke HP (tanpa /main), atau null kalau belum diketahui */
  publicUrl: () => string | null;
  /** batas laju login PIN (untuk test); default LoginLimiter() */
  loginLimiter?: LoginLimiter;
}

const HOST_COOKIE = 'peluang_host';
const SSE_PING_MS = 15_000;
const HOST_SESSION_MS = 12 * 60 * 60_000;
const HOST_SESSION_CAP = 20;
const JOIN_PER_MINUTE = 60;

export function createApp(opts: AppOptions) {
  const { store } = opts;
  const state = { roomId: opts.roomId, lastOrigin: 'http://localhost:8787' };
  const joinUrl = () => `${(opts.publicUrl() ?? state.lastOrigin).replace(/\/$/, '')}/main`;
  const hub = new Hub(store, joinUrl);
  const rng = cryptoRng();
  /** token sesi bandar → waktu kedaluwarsa (dibatasi HOST_SESSION_CAP, yang paling lama dibuang) */
  const hostTokens = new Map<string, number>();
  const loginLimiter = opts.loginLimiter ?? new LoginLimiter();
  const joinLimiter = new WindowLimiter(JOIN_PER_MINUTE, 60_000);

  const app = new Hono();

  app.onError((err, c) => {
    if (err instanceof ApiError) return c.json({ error: err.message }, err.status);
    const code = (err as { code?: string }).code;
    if (code === '40P01' || code === '40001') return c.json({ error: 'Server sedang sibuk. Coba lagi.' }, 409);
    console.error('[api]', err);
    return c.json({ error: 'Server error. Coba lagi sebentar.' }, 500);
  });

  const bearer = (c: Context) => {
    const h = c.req.header('authorization') ?? '';
    return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  };
  const body = async (c: Context): Promise<Record<string, unknown>> => {
    try {
      const b = await c.req.json();
      return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };
  const client = (c: Context): ClientAddr => {
    let sock: string | undefined;
    try {
      sock = getConnInfo(c).remote.address;
    } catch {
      sock = undefined; // app.request() di test tidak punya socket
    }
    return trustedClient(sock, c.req.header('x-forwarded-for'));
  };
  const isHost = (c: Context) => {
    const t = getCookie(c, HOST_COOKIE);
    if (!t) return false;
    const exp = hostTokens.get(t);
    if (exp === undefined) return false;
    if (exp < Date.now()) {
      hostTokens.delete(t);
      return false;
    }
    return true;
  };
  const tooMany = (c: Context, waitMs: number, what: string) => {
    const s = Math.max(1, Math.ceil(waitMs / 1000));
    c.header('Retry-After', String(s));
    return c.json({ error: `${what} Tunggu ${s} detik.` }, 429);
  };
  const noteOrigin = (c: Context) => {
    const host = c.req.header('x-forwarded-host') ?? c.req.header('host');
    const proto = c.req.header('x-forwarded-proto') ?? new URL(c.req.url).protocol.replace(':', '');
    if (host) state.lastOrigin = `${proto}://${host}`;
  };
  const requireHost = (c: Context) => {
    if (!isHost(c)) throw new ApiError(401, 'Masukkan PIN bandar dulu.');
    noteOrigin(c);
  };

  app.get('/api/health', (c) => c.json({ ok: true }));

  // ---------- pemain ----------

  app.get('/api/room/:code', async (c) => {
    const room = await store.roomByCode(c.req.param('code'));
    if (!room) throw new ApiError(404, 'Kode meja tidak ditemukan. Cek lagi di layar proyektor.');
    return c.json({ room: await store.roomPublic(room), ticker: hub.ticker(room.id) });
  });

  app.post('/api/join', async (c) => {
    if (!joinLimiter.take(client(c))) return tooMany(c, 60_000, 'Terlalu banyak percobaan masuk dari jaringan ini.');
    const b = await body(c);
    const { token, room } = await store.join(b.code, b.nickname);
    const me = await store.me(token);
    return c.json({ token, ...me, ticker: hub.ticker(room.id) });
  });

  app.get('/api/me', async (c) => {
    const me = await store.me(bearer(c));
    const room = await store.roomByCode(me.room.code);
    return c.json({ ...me, ticker: room ? hub.ticker(room.id) : null });
  });

  app.post('/api/spin', async (c) => {
    const token = bearer(c);
    if (!token) throw new ApiError(401, 'Sesi tidak dikenal. Masuk meja dulu.');
    const b = await body(c);
    // Batas 1 putaran per 250 ms per pemain, dicek di dalam transaksi setelah token terbukti sah.
    return c.json(await store.spin(token, b.bet, rng, MIN_SPIN_INTERVAL_MS));
  });

  app.post('/api/topup', async (c) => {
    const b = await body(c);
    return c.json({ player: await store.topup(bearer(c), b.bet) });
  });
  app.post('/api/cashout', async (c) => c.json({ player: await store.cashout(bearer(c)) }));

  app.get('/api/stream', async (c) => {
    const room = await store.roomByCode(c.req.query('room'));
    if (!room) throw new ApiError(404, 'Kode meja tidak ditemukan.');
    const pub = await store.roomPublic(room);
    return sse(c, (client) => {
      client.send('room', pub);
      return hub.addPlayer(room.id, client);
    });
  });

  // ---------- bandar ----------

  app.post('/api/host/login', async (c) => {
    const who = client(c);
    const wait = loginLimiter.blockedFor(who);
    if (wait !== null) return tooMany(c, wait, 'Terlalu banyak percobaan PIN.');
    const b = await body(c);
    const pin = typeof b.pin === 'string' ? b.pin.trim().slice(0, 64) : '';
    if (!pinMatches(pin, opts.hostPin)) {
      loginLimiter.fail(who);
      throw new ApiError(401, 'PIN salah.');
    }
    loginLimiter.success(who);
    const t = newToken();
    const now = Date.now();
    for (const [k, exp] of hostTokens) if (exp < now) hostTokens.delete(k);
    while (hostTokens.size >= HOST_SESSION_CAP) hostTokens.delete(hostTokens.keys().next().value as string);
    hostTokens.set(t, now + HOST_SESSION_MS);
    const secure = (c.req.header('x-forwarded-proto') ?? new URL(c.req.url).protocol).startsWith('https');
    setCookie(c, HOST_COOKIE, t, { httpOnly: true, sameSite: 'Strict', path: '/', secure, maxAge: HOST_SESSION_MS / 1000 });
    noteOrigin(c);
    return c.json({ ok: true });
  });

  app.post('/api/host/logout', (c) => {
    const t = getCookie(c, HOST_COOKIE);
    if (t) hostTokens.delete(t);
    deleteCookie(c, HOST_COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.get('/api/host/state', async (c) => {
    requireHost(c);
    const snap = await store.hostSnapshot(state.roomId, joinUrl(), hub.fakeRtp(state.roomId));
    return c.json(snap);
  });

  app.get('/api/host/stream', async (c) => {
    requireHost(c);
    return sse(c, (client) => hub.addHost(state.roomId, client));
  });

  app.post('/api/host/rules', async (c) => {
    requireHost(c);
    const rules = await store.updateRules(state.roomId, (await body(c)) as Partial<RoomRules>);
    return c.json({ rules });
  });

  app.post('/api/host/reveal', async (c) => {
    requireHost(c);
    const b = await body(c);
    await store.setRevealed(state.roomId, b.revealed === true);
    return c.json({ ok: true });
  });

  app.post('/api/host/rig', async (c) => {
    requireHost(c);
    const b = await body(c);
    const id = b.playerId === null || b.playerId === '' || b.playerId === undefined ? null : b.playerId;
    if (id !== null && !isUuid(id)) throw new ApiError(400, 'Pemain tidak dikenal.');
    await store.setRigged(state.roomId, id);
    return c.json({ ok: true });
  });

  app.post('/api/host/kick', async (c) => {
    requireHost(c);
    const b = await body(c);
    if (!isUuid(b.playerId)) throw new ApiError(400, 'Pemain tidak dikenal.');
    const out = await store.kickPlayer(state.roomId, b.playerId);
    return c.json({ ok: true, nickname: out.nickname });
  });

  app.post('/api/host/reset', async (c) => {
    requireHost(c);
    const { room, deletedPlayers } = await store.resetKelas(state.roomId);
    state.roomId = room.id;
    return c.json({ code: room.code, deletedPlayers });
  });

  app.all('/api/*', (c) => c.json({ error: 'Tidak ditemukan.' }, 404));

  // ---------- file klien (SPA) ----------
  if (opts.distDir && existsSync(opts.distDir)) {
    const root = opts.distDir;
    app.use('/assets/*', async (c, next) => {
      await next();
      if (c.res.status === 200) c.header('Cache-Control', 'public, max-age=31536000, immutable');
    });
    app.use('*', serveStatic({ root }));
    // File yang tidak ada (mis. aset lama setelah build ulang) → 404, bukan index.html.
    app.get('*', async (c, next) => {
      if (/\.[a-z0-9]+$/i.test(c.req.path)) return c.text('Tidak ditemukan.', 404);
      await next();
    });
    // /main, /bandar, dan route lain jatuh ke index.html (jangan di-cache supaya build baru langsung terpakai)
    app.get('*', async (c, next) => {
      await next();
      c.header('Cache-Control', 'no-cache');
    });
    app.get('*', serveStatic({ root, path: 'index.html' }));
  } else {
    app.get('*', (c) =>
      c.text('Klien belum dibangun. Jalankan `npm run kelas` (build + server) atau `npm run kelas:dev`.', 404),
    );
  }

  return { app, hub, state };
}

/** Buka aliran SSE dengan ping berkala. register() mengembalikan fungsi pelepas. */
function sse(c: Context, register: (client: SseClient) => () => void) {
  c.header('Cache-Control', 'no-cache, no-transform');
  c.header('X-Accel-Buffering', 'no');
  return streamSSE(c, async (stream) => {
    let open = true;
    const client: SseClient = {
      send(event, data) {
        if (!open) return;
        stream.writeSSE({ event, data: JSON.stringify(data) }).catch(() => {
          open = false;
        });
      },
    };
    const unregister = register(client);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      unregister();
    };
    stream.onAbort(() => {
      open = false;
      release();
    });
    try {
      while (open && !stream.aborted) {
        await stream.sleep(SSE_PING_MS);
        if (open && !stream.aborted) await stream.writeSSE({ event: 'ping', data: '{}' });
      }
    } finally {
      open = false;
      release();
    }
  });
}
