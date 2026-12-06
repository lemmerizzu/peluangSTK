// Batas laju untuk PIN bandar dan /api/join. Murni (tanpa HTTP), jam bisa disuntik supaya mudah diuji.
import { createHash, timingSafeEqual } from 'node:crypto';

export interface ClientAddr {
  /** alamat yang dipakai sebagai kunci batas laju */
  ip: string;
  /**
   * true = koneksi langsung dari laptop ini (socket loopback tanpa X-Forwarded-For), mis. bandar membuka
   * http://localhost:8787/bandar. Lalu lintas Funnel juga datang dari loopback, tapi selalu membawa XFF.
   */
  local: boolean;
}

export function isLoopback(addr: string | undefined): boolean {
  if (!addr) return false;
  return addr === '::1' || addr.startsWith('127.') || addr.startsWith('::ffff:127.');
}

/**
 * [KODE INTI] Alamat klien yang bisa dipercaya. X-Forwarded-For HANYA dipercaya kalau socket-nya loopback
 * (tailscaled meneruskan Funnel dari 127.0.0.1), dan yang diambil entri TERAKHIR: entri itu ditulis oleh
 * proxy kita sendiri, sedangkan entri depan bisa dikarang klien.
 */
export function trustedClient(socketAddr: string | undefined, xff: string | undefined): ClientAddr {
  const sock = socketAddr || 'unknown';
  if (isLoopback(sock)) {
    const parts = (xff ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return { ip: last.slice(0, 64), local: false };
    return { ip: sock, local: true };
  }
  return { ip: sock, local: false };
}

/** Bandingkan PIN dalam waktu tetap: hash SHA-256 dulu supaya panjang buffer selalu sama. */
export function pinMatches(given: string, expected: string): boolean {
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b) && given.length === expected.length;
}

export interface LoginLimitOptions {
  perIp: number;
  ipLockMs: number;
  globalMax: number;
  globalWindowMs: number;
  globalLockMs: number;
  maxLockMs: number;
  mapCap: number;
}

export const LOGIN_LIMITS: LoginLimitOptions = {
  perIp: 5, // 5 kali salah dari satu alamat → kunci alamat itu
  ipLockMs: 30_000, // 30 detik, berlipat dua tiap kali terkunci lagi
  globalMax: 20, // 20 kali salah dari SEMUA alamat dalam 1 menit → semua login jarak jauh dijeda
  globalWindowMs: 60_000,
  globalLockMs: 30_000, // 30 detik, berlipat dua kalau terpicu lagi dalam 10 menit
  maxLockMs: 15 * 60_000,
  mapCap: 1000,
};

interface IpEntry {
  n: number;
  until: number;
  strikes: number;
}

/**
 * [KODE INTI] Kunci PIN bandar. Dua lapis:
 * 1. per alamat: 5 kali salah → dikunci 30 s, 60 s, 120 s, … (maks 15 menit);
 * 2. global: 20 kali salah per menit dari semua alamat jarak jauh → semua login jarak jauh dijeda bertahap.
 * Dengan PIN 6 digit dan maks ±20 tebakan per menit, menebak seluruh ruang PIN butuh lebih dari sebulan.
 * Login langsung dari laptop bandar (local) tidak ikut jeda global, supaya serangan dari luar tidak bisa
 * mengunci bandar keluar dari mejanya sendiri.
 */
export class LoginLimiter {
  private ips = new Map<string, IpEntry>();
  private globalFails: number[] = [];
  private globalUntil = 0;
  private globalStrikes = 0;
  private lastTrip = 0;

  constructor(
    private opts: LoginLimitOptions = LOGIN_LIMITS,
    private now: () => number = Date.now,
  ) {}

  /** null = boleh mencoba; angka = harus menunggu sekian ms. */
  blockedFor(c: ClientAddr): number | null {
    const t = this.now();
    if (!c.local && this.globalUntil > t) return this.globalUntil - t;
    const e = this.ips.get(c.ip);
    if (e && e.until > t) return e.until - t;
    return null;
  }

  fail(c: ClientAddr): void {
    const t = this.now();
    const o = this.opts;
    let e = this.ips.get(c.ip);
    if (!e) {
      e = { n: 0, until: 0, strikes: 0 };
      this.ips.set(c.ip, e);
      this.prune(t);
    }
    e.n++;
    if (e.n >= o.perIp) {
      e.strikes++;
      e.n = 0;
      e.until = t + Math.min(o.maxLockMs, o.ipLockMs * 2 ** (e.strikes - 1));
    }
    if (c.local) return;
    this.globalFails.push(t);
    while (this.globalFails.length && this.globalFails[0] <= t - o.globalWindowMs) this.globalFails.shift();
    if (this.globalFails.length >= o.globalMax) {
      this.globalStrikes = t - this.lastTrip < 10 * 60_000 ? this.globalStrikes + 1 : 1;
      this.lastTrip = t;
      this.globalUntil = t + Math.min(o.maxLockMs, o.globalLockMs * 2 ** (this.globalStrikes - 1));
      this.globalFails = [];
    }
  }

  success(c: ClientAddr): void {
    this.ips.delete(c.ip);
  }

  get size(): number {
    return this.ips.size;
  }

  /** Batasi ukuran map: buang entri yang tidak terkunci dulu, lalu yang paling lama. */
  private prune(t: number): void {
    if (this.ips.size <= this.opts.mapCap) return;
    for (const [k, v] of this.ips) {
      if (v.until <= t) this.ips.delete(k);
      if (this.ips.size <= this.opts.mapCap / 2) return;
    }
    for (const k of this.ips.keys()) {
      if (this.ips.size <= this.opts.mapCap) return;
      this.ips.delete(k);
    }
  }
}

/**
 * Batas laju sederhana per alamat dengan jendela tetap. Dipakai untuk /api/join.
 * Batasnya longgar (60/menit) karena satu kelas di Wi-Fi kampus bisa keluar lewat satu alamat NAT yang sama.
 */
export class WindowLimiter {
  private hits = new Map<string, { n: number; start: number }>();

  constructor(
    private max: number,
    private windowMs: number,
    private cap = 2000,
    private now: () => number = Date.now,
  ) {}

  /** true = boleh; false = melewati batas. Klien lokal tidak dibatasi. */
  take(c: ClientAddr): boolean {
    if (c.local) return true;
    const t = this.now();
    let e = this.hits.get(c.ip);
    if (!e || t - e.start >= this.windowMs) {
      this.hits.delete(c.ip);
      e = { n: 0, start: t };
      this.hits.set(c.ip, e);
      if (this.hits.size > this.cap) {
        for (const [k, v] of this.hits) {
          if (this.hits.size <= this.cap) break;
          if (t - v.start >= this.windowMs || this.hits.size > this.cap) this.hits.delete(k);
        }
      }
    }
    e.n++;
    return e.n <= this.max;
  }

  get size(): number {
    return this.hits.size;
  }
}
