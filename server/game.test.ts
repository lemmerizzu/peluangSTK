import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../src/kelas/protocol';
import { CODE_ALPHABET, cleanNickname, cryptoRng, fakeTicker, hashToken, isValidBet, jackpotChance, jackpotContribution, mergeRules, normalizeCode, pickMode, randomRoomCode } from './game';

describe('aturan mesin', () => {
  it('mode pancing: N putaran pertama BAIT, lalu TIGHT', () => {
    const r = { ...DEFAULT_RULES, mode: 'bait' as const, baitSpins: 30 };
    expect(pickMode(r, 0)).toBe('bait');
    expect(pickMode(r, 29)).toBe('bait');
    expect(pickMode(r, 30)).toBe('tight');
    expect(pickMode({ ...r, mode: 'std' }, 0)).toBe('std');
    expect(pickMode({ ...r, mode: 'tight' }, 0)).toBe('tight');
  });

  it('jackpot: normal 1/1500 untuk semua, diatur → hanya satu pemain 1/40', () => {
    expect(jackpotChance(DEFAULT_RULES, null, 'a')).toBeCloseTo(1 / 1500);
    expect(jackpotChance(DEFAULT_RULES, 'a', 'a')).toBeCloseTo(1 / 40);
    expect(jackpotChance(DEFAULT_RULES, 'a', 'b')).toBe(0);
    expect(jackpotContribution(DEFAULT_RULES, 2000)).toBe(20);
  });

  it('taruhan hanya Rp1.000 / 2.000 / 5.000 / 10.000 / 20.000 / 50.000 / 100.000', () => {
    expect([1000, 2000, 5000, 10000, 20000, 50000, 100000].every(isValidBet)).toBe(true);
    expect([0, 1500, -1000, 15000, 200000, '2000', null].some((b) => isValidBet(b))).toBe(false);
  });

  it('mergeRules membatasi nilai dan mengabaikan isian aneh', () => {
    const r = mergeRules(DEFAULT_RULES, { baitSpins: -5, jackpotPct: 99, mode: 'x' as never, topupEnabled: 'ya' as never });
    expect(r.baitSpins).toBe(0);
    expect(r.jackpotPct).toBe(10);
    expect(r.mode).toBe(DEFAULT_RULES.mode);
    expect(r.topupEnabled).toBe(DEFAULT_RULES.topupEnabled);
  });
});

describe('identitas', () => {
  it('kode meja 4 karakter tanpa 0/O/1/I', () => {
    for (let i = 0; i < 200; i++) expect(randomRoomCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    expect(CODE_ALPHABET).not.toMatch(/[0O1I]/);
    expect(normalizeCode(' 7q4k ')).toBe('7Q4K');
    expect(normalizeCode('7Q4')).toBeNull();
    expect(normalizeCode('O0I1')).toBeNull();
  });

  it('nama samaran 2–20 karakter, karakter HTML ditolak', () => {
    expect(cleanNickname('  kancil   88 ')).toEqual({ ok: true, value: 'kancil 88' });
    expect(cleanNickname('si_paling-hoki.2')).toMatchObject({ ok: true });
    expect(cleanNickname('Bébé')).toMatchObject({ ok: true });
    expect(cleanNickname('a')).toMatchObject({ ok: false });
    expect(cleanNickname('x'.repeat(21))).toMatchObject({ ok: false });
    for (const bad of ['<b>hi</b>', 'a&b', 'tom"s', "o'neil", 'x`y']) expect(cleanNickname(bad)).toMatchObject({ ok: false });
  });

  it('token disimpan sebagai hash sha256', () => {
    expect(hashToken('abc')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});

describe('acak', () => {
  it('RNG crypto berada di [0, 1) dan rata-ratanya ~0,5', () => {
    const rng = cryptoRng();
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const x = rng();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      sum += x;
    }
    expect(sum / 20000).toBeGreaterThan(0.48);
    expect(sum / 20000).toBeLessThan(0.52);
  });

  it('ticker palsu: format nama dan RTP LIVE 95,0–98,9%', () => {
    for (let i = 0; i < 200; i++) {
      const t = fakeTicker();
      expect(t.text).toMatch(/^[a-z]+\*\*\*\d{2} menang$/);
      expect(t.amount).toMatch(/^Rp\d{1,2},\d jt$/);
      expect(t.rtpLive).toBeGreaterThanOrEqual(95);
      expect(t.rtpLive).toBeLessThanOrEqual(98.9);
    }
  });
});
