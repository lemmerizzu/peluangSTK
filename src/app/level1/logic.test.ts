import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/rng';
import { P_TRIPLE_SEVEN, applyOp, isTwin, sampleSpace, spinMany } from './logic';

describe('operasi himpunan (Venn Level 1)', () => {
  it('cocok dengan mockup', () => {
    expect(applyOp('and')).toEqual(['ceri', 'semangka']);
    expect(applyOp('or')).toEqual(['lemon', 'ceri', 'semangka', 'tujuh']);
    expect(applyOp('min')).toEqual(['lemon']);
    expect(applyOp('xor')).toEqual(['lemon', 'tujuh']);
    expect(applyOp('comp')).toEqual(['tujuh', 'lonceng', 'bintang']);
  });
  it('n(A ∪ B) = n(A) + n(B) − n(A ∩ B)', () => {
    expect(applyOp('or').length).toBe(3 + 3 - applyOp('and').length);
  });
});

describe('ruang sampel 2 gulungan mini', () => {
  it('berisi 9 pasangan unik, 3 di antaranya kembar', () => {
    const s = sampleSpace();
    expect(s).toHaveLength(9);
    expect(new Set(s.map((p) => p.join('-'))).size).toBe(9);
    expect(s.filter(isTwin)).toHaveLength(3);
  });
});

describe('slot mini', () => {
  it('P(tiga Tujuh) = 1/216', () => {
    expect(P_TRIPLE_SEVEN).toBeCloseTo(1 / 216, 12);
  });
  it('frekuensi relatif mendekati 1/216 untuk banyak putaran', () => {
    const { tally } = spinMany(mulberry32(12345), 216_000, { spins: 0, sevens: 0 });
    expect(tally.spins).toBe(216_000);
    // Harapan 1.000, simpangan baku ≈ 31,6; toleransi ±5σ.
    expect(Math.abs(tally.sevens - 1000)).toBeLessThan(160);
  });
  it('seed sama memberi hasil sama (bisa diulang)', () => {
    const a = spinMany(mulberry32(7), 500, { spins: 0, sevens: 0 });
    const b = spinMany(mulberry32(7), 500, { spins: 0, sevens: 0 });
    expect(a).toEqual(b);
  });
  it('melanjutkan hitungan dari tally sebelumnya', () => {
    const samples: number[] = [];
    const { tally } = spinMany(mulberry32(1), 10, { spins: 90, sevens: 2 }, (t) => samples.push(t.spins), 5);
    expect(tally.spins).toBe(100);
    expect(tally.sevens).toBeGreaterThanOrEqual(2);
    expect(samples).toEqual([95, 100]);
  });
});
