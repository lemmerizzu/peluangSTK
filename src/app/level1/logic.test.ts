import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/rng';
import { COMPARE_AT, P_TRIPLE_SEVEN, applyOp, fairRange, fillSlot, inFairRange, isTwin, jamComparison, sampleSpace, spinMany } from './logic';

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

describe('menyusun ruang sampel (validasi pasangan)', () => {
  it('daftar: pasangan baru diterima, pasangan yang sudah ada ditolak', () => {
    expect(fillSlot({ method: 'daftar', first: 'ceri' }, 'tujuh', [])).toEqual({ ok: true, pair: ['ceri', 'tujuh'] });
    expect(fillSlot({ method: 'daftar', first: 'ceri' }, 'tujuh', ['ceri-tujuh'])).toEqual({
      ok: false,
      reason: 'dobel',
      pair: ['ceri', 'tujuh'],
    });
  });
  it('pohon: cabang menerima simbol gulungan 2 apa pun yang belum ada di cabang itu', () => {
    const found = ['lemon-ceri'];
    expect(fillSlot({ method: 'pohon', first: 'lemon' }, 'ceri', found).ok).toBe(false);
    expect(fillSlot({ method: 'pohon', first: 'lemon' }, 'lemon', found).ok).toBe(true);
    // Cabang lain tidak terpengaruh: (Ceri, Ceri) belum ada.
    expect(fillSlot({ method: 'pohon', first: 'ceri' }, 'ceri', found).ok).toBe(true);
  });
  it('tabel: gulungan 2 harus sama dengan kolom sel', () => {
    expect(fillSlot({ method: 'tabel', first: 'tujuh', col: 'lemon' }, 'ceri', [])).toEqual({
      ok: false,
      reason: 'kolom',
      pair: ['tujuh', 'ceri'],
    });
    expect(fillSlot({ method: 'tabel', first: 'tujuh', col: 'lemon' }, 'lemon', [])).toEqual({ ok: true, pair: ['tujuh', 'lemon'] });
  });
  it('menyusun 9 pasangan lewat validasi menghasilkan S yang sama dengan sampleSpace', () => {
    const found: string[] = [];
    for (const [a, b] of sampleSpace()) {
      const r = fillSlot({ method: 'pohon', first: a }, b, found);
      if (r.ok) found.push(r.pair.join('-'));
    }
    expect(found).toHaveLength(9);
    expect(fillSlot({ method: 'pohon', first: 'ceri' }, 'ceri', found).ok).toBe(false);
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

describe('slot mini per jam: rentang wajar dan ambang pembanding', () => {
  it('rentang wajar = p ± 2σ binomial, menyempit kalau putaran bertambah', () => {
    const p = 1 / 216;
    const r1000 = fairRange(1000);
    const sd = Math.sqrt((p * (1 - p)) / 1000);
    expect(r1000.lo).toBeCloseTo(p - 2 * sd, 12);
    expect(r1000.hi).toBeCloseTo(p + 2 * sd, 12);
    const r10000 = fairRange(10000);
    expect(r10000.hi - r10000.lo).toBeLessThan(r1000.hi - r1000.lo);
  });
  it('batas bawah tidak negatif untuk putaran sedikit', () => {
    expect(fairRange(10).lo).toBe(0);
  });
  it('3 dari 1.000 (0,3%) masih wajar; 15 dari 1.000 (1,5%) tidak', () => {
    expect(inFairRange({ spins: 1000, sevens: 3 })).toBe(true);
    expect(inFairRange({ spins: 1000, sevens: 15 })).toBe(false);
  });
  it('kalimat pembanding baru muncul kalau minimal dua jam punya ≥ 1.000 putaran', () => {
    const order = ['02.00', '09.00', '14.00'] as const;
    expect(COMPARE_AT).toBe(1000);
    // Satu jam besar, satu jam kecil: belum boleh dibandingkan.
    expect(jamComparison({ '02.00': { spins: 1000, sevens: 3 }, '14.00': { spins: 999, sevens: 0 } }, order)).toBeNull();
    // 100 putaran per jam dengan beda besar: tetap null (tidak boleh "membuktikan" jam gacor).
    expect(jamComparison({ '02.00': { spins: 100, sevens: 3 }, '14.00': { spins: 100, sevens: 0 } }, order)).toBeNull();
    const c = jamComparison({ '02.00': { spins: 1000, sevens: 7 }, '09.00': { spins: 2000, sevens: 6 }, '14.00': { spins: 50, sevens: 5 } }, order);
    expect(c).not.toBeNull();
    expect(c!.low.jam).toBe('09.00');
    expect(c!.high.jam).toBe('02.00');
    expect(c!.outside).toEqual([]);
  });
  it('menandai jam di luar rentang wajar', () => {
    const c = jamComparison({ '02.00': { spins: 1000, sevens: 15 }, '09.00': { spins: 1000, sevens: 4 } }, ['02.00', '09.00'] as const);
    expect(c!.outside).toEqual(['02.00']);
  });
  it('dua jam dengan frekuensi sama tetap memberi dua jam berbeda', () => {
    const c = jamComparison({ a: { spins: 1000, sevens: 4 }, b: { spins: 1000, sevens: 4 } }, ['a', 'b'] as const);
    expect(c!.low.jam).not.toBe(c!.high.jam);
  });
});
