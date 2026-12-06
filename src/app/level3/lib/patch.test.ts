// Test untuk tambalan review Level 3: arah Bayes, aliran acak Bayes, odds parlay, kuis, format.
import { describe, expect, it } from 'vitest';
import { CONFIG_BAIT, CONFIG_STANDARD } from '../../../lib/slot';
import { bayesDirection } from '../tabs/Bayes';
import { shuffleQuiz } from '../tabs/Kuis';
import { posterior } from './bayes';
import { empirical, empiricalSync, pickBait, sessionPath, wonEarly, BAYES_CAPITAL, BAYES_ROUNDS } from './bayesSim';
import { oddsList, texNumT } from './format';
import { parlayRtp } from './parlay';

describe('Bayes: tiga cabang', () => {
  it('arah perubahan mengikuti perbandingan likelihood hasil yang terlihat', () => {
    expect(bayesDirection(0.53, 0.39)).toBe(1);
    expect(bayesDirection(0.2, 0.6)).toBe(-1);
    expect(bayesDirection(0.4, 0.4)).toBe(0);
    // cocok dengan posterior: naik, turun, tetap
    expect(posterior({ prior: 0.4, likeBait: 0.53, likeNormal: 0.39 }, true)).toBeGreaterThan(0.4);
    expect(posterior({ prior: 0.4, likeBait: 0.2, likeNormal: 0.6 }, true)).toBeLessThan(0.4);
    expect(posterior({ prior: 0.4, likeBait: 0.4, likeNormal: 0.4 }, true)).toBeCloseTo(0.4, 12);
  });
});

describe('Bayes: simulasi', () => {
  it('pilihan mesin mengikuti prior (frekuensi ≈ prior)', () => {
    let bait = 0;
    for (let s = 0; s < 4000; s++) if (pickBait(s * 7919 + 1, 0.4)) bait++;
    expect(bait / 4000).toBeGreaterThan(0.37);
    expect(bait / 4000).toBeLessThan(0.43);
  });

  it('sesi 30 putaran: panjang 31, mulai dari modal, menang awal = saldo akhir > modal', () => {
    const path = sessionPath(CONFIG_STANDARD, 1234);
    expect(path).toHaveLength(BAYES_ROUNDS + 1);
    expect(path[0]).toBe(BAYES_CAPITAL);
    expect(wonEarly(path)).toBe(path[BAYES_ROUNDS] > BAYES_CAPITAL);
  });

  it('versi dipotong per irisan waktu sama persis dengan versi sinkron', async () => {
    const sync = empiricalSync(CONFIG_BAIT, 200, 101);
    const sliced = await empirical(CONFIG_BAIT, 200, 101, { cancelled: false });
    expect(sliced).toBe(sync);
    expect(sync).toBeGreaterThanOrEqual(0);
    expect(sync).toBeLessThanOrEqual(1);
  });

  it('bisa dibatalkan', async () => {
    const h = { cancelled: true };
    expect(await empirical(CONFIG_BAIT, 50_000, 1, h)).toBeNull();
  });
});

describe('Parlay: odds di atas harga adil', () => {
  it('odds 2,10 di semua tim: RTP > 1 (bandar rugi)', () => {
    expect(parlayRtp([2.1, 2.1, 2.1])).toBeGreaterThan(1);
    expect(parlayRtp([2, 2, 2, 2])).toBeCloseTo(1, 12);
  });
  it('daftar odds campur tanpa duplikat', () => {
    expect(oddsList([1.9, 2.1, 1.9, 2.5])).toBe('1,90 / 2,10 / 2,50');
    expect(oddsList([1.9, 1.9])).toBe('1,90');
  });
});

describe('Kuis: acak urutan pilihan', () => {
  const base = [
    { q: 'a', options: ['w', 'x', 'y', 'z'], answer: 1, why: '' },
    { q: 'b', options: ['p', 'q', 'r', 's'], answer: 3, why: '' },
  ];
  it('jawaban tetap menunjuk teks yang sama dan urutan stabil untuk seed yang sama', () => {
    const a = shuffleQuiz(base, 42);
    const b = shuffleQuiz(base, 42);
    expect(a).toEqual(b);
    expect(a[0].options[a[0].answer]).toBe('x');
    expect(a[1].options[a[1].answer]).toBe('s');
    expect([...a[0].options].sort()).toEqual(['w', 'x', 'y', 'z']);
  });
});

describe('Format rumus Bayes', () => {
  it('nol di belakang dibuang', () => {
    expect(texNumT(0.4)).toBe('0{,}4');
    expect(texNumT(0.475)).toBe('0{,}475');
    expect(texNumT(0.6)).toBe('0{,}6');
  });
});
