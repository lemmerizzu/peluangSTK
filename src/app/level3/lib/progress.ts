// Penyimpan skor kuis SEMENTARA untuk Level 3. `src/app/progress.ts` (recordQuiz) belum ada di
// branch ini; integrator mengganti isi fungsi ini dengan `recordQuiz(level, score)`.
// Skala skor 0–1 (benar / jumlah soal).

const KEY = (level: number) => `peluangstk:quiz:${level}`;

export function saveQuizScore(level: number, score: number): void {
  const s = Math.max(0, Math.min(1, score));
  try {
    window.localStorage.setItem(KEY(level), JSON.stringify({ score: s, at: Date.now() }));
  } catch {
    // localStorage bisa diblokir (mode privat); skor cukup hilang, app tetap jalan.
  }
}
