// Skor kuis Level 3 disimpan lewat kemajuan bersama app (src/app/progress.ts).
// Skala skor 0–1 (benar / jumlah soal).
import { recordQuiz } from '../../progress';

export function saveQuizScore(level: number, score: number): void {
  recordQuiz(level, score);
}
