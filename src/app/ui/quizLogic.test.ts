import { describe, expect, it } from 'vitest';
import { countCorrect, pickAnswer, quizOutcome } from './quizLogic';

describe('pickAnswer', () => {
  it('mengisi soal yang belum dijawab', () => {
    expect(pickAnswer([null, null], 1, 3)).toEqual([null, 3]);
  });
  it('soal yang sudah dijawab tidak berubah (klik ganda cepat aman)', () => {
    const a = pickAnswer([null, null], 0, 2);
    const b = pickAnswer(a, 0, 1);
    expect(b).toBe(a);
    expect(b).toEqual([2, null]);
  });
  it('dua update beruntun dari state yang sama tetap menyimpan keduanya lewat updater fungsional', () => {
    let s: (number | null)[] = [null, null, null];
    const updates = [(p: (number | null)[]) => pickAnswer(p, 0, 1), (p: (number | null)[]) => pickAnswer(p, 2, 0)];
    for (const u of updates) s = u(s);
    expect(s).toEqual([1, null, 0]);
  });
});

describe('countCorrect', () => {
  it('menghitung jawaban benar saja', () => {
    expect(countCorrect([1, 2, null, 0], [1, 0, 2, 0])).toBe(2);
  });
});

describe('quizOutcome', () => {
  const base = { level: 1 as const, passScore: 0.7 };
  it('lulus pertama kali', () => {
    expect(quizOutcome({ ...base, score: 0.8, best: 0.8, nextOpen: true })).toEqual({
      passed: true,
      message: 'Lulus. Level 2 sekarang terbuka.',
    });
  });
  it('ulang kuis dan gagal: level tetap terbuka, sebut skor terbaik', () => {
    const r = quizOutcome({ level: 1, passScore: 0.7, score: 0.4, best: 0.8, nextOpen: true });
    expect(r.passed).toBe(false);
    expect(r.message).toBe('Level 2 tetap terbuka, skor terbaikmu 80%.');
  });
  it('ulang kuis Level 2 dan gagal', () => {
    expect(quizOutcome({ level: 2, passScore: 0.7, score: 0.6, best: 0.8, nextOpen: true }).message).toBe(
      'Level 3 tetap terbuka, skor terbaikmu 80%.',
    );
  });
  it('lulus lagi dengan skor lebih rendah dari terbaik', () => {
    expect(quizOutcome({ ...base, score: 0.8, best: 1, nextOpen: true }).message).toBe(
      'Lulus. Level 2 sekarang terbuka. Skor terbaikmu 100%.',
    );
  });
  it('belum pernah lulus', () => {
    expect(quizOutcome({ ...base, score: 0.6, best: 0.6, nextOpen: false }).message).toMatch(/^Butuh minimal 70% untuk membuka Level 2\./);
  });
  it('gagal tapi level berikutnya terbuka lewat mode presentasi', () => {
    expect(quizOutcome({ ...base, score: 0.2, best: undefined, nextOpen: true }).message).toMatch(/mode presentasi/);
  });
  it('tepat 70% dihitung lulus', () => {
    expect(quizOutcome({ ...base, score: 0.7, best: 0.7, nextOpen: true }).passed).toBe(true);
  });
  it('Level 3 tidak menyebut level berikutnya', () => {
    expect(quizOutcome({ level: 3, passScore: 0.7, score: 1, best: 1, nextOpen: false }).message).toBe('Lulus.');
  });
});
