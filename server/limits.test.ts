import { describe, expect, it } from 'vitest';
import { LoginLimiter, LOGIN_LIMITS, WindowLimiter, pinMatches, trustedClient } from './limits';

describe('alamat klien tepercaya', () => {
  it('XFF diabaikan kalau socket bukan loopback', () => {
    expect(trustedClient('203.0.113.5', '10.0.0.1')).toEqual({ ip: '203.0.113.5', local: false });
  });
  it('dari loopback (Funnel): pakai entri XFF TERAKHIR, bukan yang pertama', () => {
    expect(trustedClient('127.0.0.1', '6.6.6.6, 198.51.100.7')).toEqual({ ip: '198.51.100.7', local: false });
    expect(trustedClient('::ffff:127.0.0.1', '198.51.100.7')).toEqual({ ip: '198.51.100.7', local: false });
  });
  it('loopback tanpa XFF = laptop bandar sendiri', () => {
    expect(trustedClient('::1', undefined)).toEqual({ ip: '::1', local: true });
    expect(trustedClient(undefined, undefined)).toEqual({ ip: 'unknown', local: false });
  });
});

describe('PIN', () => {
  it('dibandingkan lewat hash, panjang beda tetap ditolak', () => {
    expect(pinMatches('123456', '123456')).toBe(true);
    expect(pinMatches('123457', '123456')).toBe(false);
    expect(pinMatches('1234567', '123456')).toBe(false);
    expect(pinMatches('', '123456')).toBe(false);
  });
});

describe('kunci login', () => {
  it('per alamat: 5 salah → terkunci, lalu berlipat dua', () => {
    let t = 0;
    const l = new LoginLimiter(LOGIN_LIMITS, () => t);
    const a = { ip: '198.51.100.1', local: false };
    for (let i = 0; i < 4; i++) l.fail(a);
    expect(l.blockedFor(a)).toBeNull();
    l.fail(a);
    expect(l.blockedFor(a)).toBe(30_000);
    t += 30_000;
    expect(l.blockedFor(a)).toBeNull();
    for (let i = 0; i < 5; i++) l.fail(a);
    expect(l.blockedFor(a)).toBe(60_000);
  });

  it('global: 20 salah per menit dari alamat berbeda-beda → semua alamat jarak jauh dijeda, bandar lokal tidak', () => {
    let t = 0;
    const l = new LoginLimiter(LOGIN_LIMITS, () => t);
    for (let i = 0; i < 20; i++) {
      const c = { ip: `10.0.0.${i}`, local: false };
      expect(l.blockedFor(c)).toBeNull();
      l.fail(c);
      t += 100;
    }
    expect(l.blockedFor({ ip: '10.9.9.9', local: false })).toBeGreaterThan(0);
    expect(l.blockedFor({ ip: '127.0.0.1', local: true })).toBeNull();
    // Terpicu lagi dalam 10 menit → jeda berlipat dua.
    t += 30_000;
    expect(l.blockedFor({ ip: '10.9.9.9', local: false })).toBeNull();
    for (let i = 0; i < 20; i++) l.fail({ ip: `10.1.0.${i}`, local: false });
    expect(l.blockedFor({ ip: '10.9.9.9', local: false })).toBe(60_000);
  });

  it('ukuran map dibatasi', () => {
    const l = new LoginLimiter({ ...LOGIN_LIMITS, globalMax: 1e9, mapCap: 50 });
    for (let i = 0; i < 500; i++) l.fail({ ip: `ip${i}`, local: false });
    expect(l.size).toBeLessThanOrEqual(51);
  });
});

describe('batas laju join', () => {
  it('maks N per jendela per alamat; lokal tidak dibatasi; map dibatasi', () => {
    let t = 0;
    const w = new WindowLimiter(3, 60_000, 10, () => t);
    const a = { ip: 'a', local: false };
    expect([w.take(a), w.take(a), w.take(a), w.take(a)]).toEqual([true, true, true, false]);
    expect(w.take({ ip: 'l', local: true })).toBe(true);
    t += 60_000;
    expect(w.take(a)).toBe(true);
    for (let i = 0; i < 100; i++) w.take({ ip: `x${i}`, local: false });
    expect(w.size).toBeLessThanOrEqual(10);
  });
});
