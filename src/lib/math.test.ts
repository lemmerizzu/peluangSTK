import { describe, expect, it } from 'vitest';
import { circular, distinctArrangements, factorial, fmtBig, fraction, multinomial, nCr, nPr } from './math';

describe('factorial', () => {
  it('menghitung nilai kecil', () => {
    expect(factorial(0)).toBe(1n);
    expect(factorial(1)).toBe(1n);
    expect(factorial(4)).toBe(24n);
    expect(factorial(10)).toBe(3628800n);
  });
  it('tetap eksak untuk n besar (BigInt)', () => {
    expect(factorial(25)).toBe(15511210043330985984000000n);
  });
  it('menolak n negatif atau pecahan', () => {
    expect(() => factorial(-1)).toThrow();
    expect(() => factorial(2.5)).toThrow();
  });
});

describe('permutasi nPr (Dalil 2)', () => {
  it('juara 1–3 dari 10 tim = 720', () => {
    expect(nPr(10, 3)).toBe(720n);
  });
  it('nPn = n! (Dalil 1)', () => {
    expect(nPr(6, 6)).toBe(factorial(6));
  });
  it('6 digit tanpa pengulangan = 151.200', () => {
    expect(nPr(10, 6)).toBe(151200n);
  });
  it('r di luar rentang = 0', () => {
    expect(nPr(3, 4)).toBe(0n);
    expect(nPr(3, -1)).toBe(0n);
  });
});

describe('permutasi siklis (Dalil 3, ralat slide 31)', () => {
  it('(n−1)!, bukan (n−r)!', () => {
    expect(circular(5)).toBe(24n);
    expect(circular(4)).toBe(6n);
    expect(circular(1)).toBe(1n);
  });
  it('n ≤ 0 = 0', () => {
    expect(circular(0)).toBe(0n);
  });
});

describe('permutasi unsur sama (Dalil 4) dan sekatan (Dalil 5)', () => {
  it('tiket bolak-balik 1234/1123/1122/1112 = 24/12/6/4', () => {
    expect(distinctArrangements('1234')).toBe(24n);
    expect(distinctArrangements('1123')).toBe(12n);
    expect(distinctArrangements('1122')).toBe(6n);
    expect(distinctArrangements('1112')).toBe(4n);
    expect(distinctArrangements('1111')).toBe(1n);
  });
  it('sekatan 9 benda ke sel 4, 3, 2 = 1.260', () => {
    expect(multinomial([4, 3, 2])).toBe(1260n);
  });
  it('sel kosong tidak mengubah hasil (0! = 1)', () => {
    expect(multinomial([3, 0, 2])).toBe(10n);
  });
});

describe('kombinasi nCr', () => {
  it('nilai umum', () => {
    expect(nCr(10, 4)).toBe(210n);
    expect(nCr(8, 3)).toBe(56n);
    expect(nCr(5, 0)).toBe(1n);
    expect(nCr(5, 5)).toBe(1n);
  });
  it('simetris: C(n, r) = C(n, n−r)', () => {
    for (let r = 0; r <= 12; r++) expect(nCr(12, r)).toBe(nCr(12, 12 - r));
  });
  it('nCr = nPr / r!', () => {
    expect(nCr(20, 6)).toBe(nPr(20, 6) / factorial(6));
  });
  it('r di luar rentang = 0', () => {
    expect(nCr(4, 5)).toBe(0n);
  });
});

describe('format', () => {
  it('fmtBig memakai titik ribuan', () => {
    expect(fmtBig(1000000n)).toBe('1.000.000');
    expect(fmtBig(720n)).toBe('720');
  });
  it('fraction menyederhanakan', () => {
    expect(fraction(3, 9)).toBe('1/3');
    expect(fraction(2, 6)).toBe('1/3');
  });
});
