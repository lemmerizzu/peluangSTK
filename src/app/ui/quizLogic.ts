// Logika kuis murni (tanpa React) supaya bisa dites: memilih jawaban dan pesan akhir.

/** Isi jawaban soal qi. Soal yang sudah dijawab tidak bisa diganti (mengembalikan array yang sama). */
export function pickAnswer(prev: readonly (number | null)[], qi: number, oi: number): (number | null)[] {
  if (qi < 0 || qi >= prev.length || prev[qi] !== null) return prev as (number | null)[];
  const next = prev.slice();
  next[qi] = oi;
  return next;
}

/** Banyak jawaban benar. */
export function countCorrect(picked: readonly (number | null)[], answers: readonly number[]): number {
  return picked.filter((p, i) => p !== null && p === answers[i]).length;
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export interface QuizOutcomeInput {
  level: 1 | 2 | 3;
  /** Skor percobaan ini, 0–1. */
  score: number;
  /** Skor terbaik yang tersimpan (sudah termasuk percobaan ini), 0–1, atau undefined. */
  best: number | undefined;
  /** Level berikutnya sudah terbuka (lewat kuis lulus atau mode presentasi). */
  nextOpen: boolean;
  passScore: number;
}

// [KODE INTI] Pesan akhir kuis: jujur soal skor percobaan ini vs skor terbaik yang membuka level berikutnya.
export function quizOutcome({ level, score, best, nextOpen, passScore }: QuizOutcomeInput): { passed: boolean; message: string } {
  const eps = 1e-9;
  const passed = score >= passScore - eps;
  const bestScore = Math.max(score, best ?? 0);
  const bestPassed = bestScore >= passScore - eps;
  const bestNote = bestScore > score + eps ? ` Skor terbaikmu ${pct(bestScore)}.` : '';
  if (level === 3) {
    if (passed) return { passed, message: `Lulus.${bestNote}` };
    if (bestPassed) return { passed, message: `Kali ini belum lulus, tapi skor terbaikmu ${pct(bestScore)} tetap tersimpan.` };
    return { passed, message: `Butuh minimal ${pct(passScore)} untuk lulus. Baca lagi penjelasan di tab sebelumnya, lalu ulangi.` };
  }
  const nextLv = level + 1;
  if (passed) return { passed, message: `Lulus. Level ${nextLv} sekarang terbuka.${bestNote}` };
  if (bestPassed) return { passed, message: `Level ${nextLv} tetap terbuka, skor terbaikmu ${pct(bestScore)}.` };
  if (nextOpen)
    return {
      passed,
      message: `Level ${nextLv} sudah terbuka lewat mode presentasi, tapi kuis ini butuh minimal ${pct(passScore)} untuk lulus. Baca lagi penjelasan di tab sebelumnya, lalu ulangi.`,
    };
  return {
    passed,
    message: `Butuh minimal ${pct(passScore)} untuk membuka Level ${nextLv}. Baca lagi penjelasan di tab sebelumnya, lalu ulangi.`,
  };
}
