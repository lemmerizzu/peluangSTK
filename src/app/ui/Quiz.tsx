import { useState, type ReactNode } from 'react';
import { PASS_SCORE, recordQuiz, useProgress, type Level } from '../progress';
import { fmtPct } from '../../lib/math';
import { Button } from './Button';
import { CheckIcon, CrossIcon } from './icons';
import './ui.css';

/** Satu soal pilihan ganda. `answer` = indeks opsi yang benar. */
export interface QuizQuestion {
  q: ReactNode;
  options: ReactNode[];
  answer: number;
  /** Penjelasan singkat yang muncul setelah menjawab (benar atau salah). */
  explain: ReactNode;
}

/**
 * Quiz: kuis pilihan ganda di akhir level. Umpan balik langsung per soal; skor disimpan ke progress
 * (skor terbaik) setelah semua soal terjawab.
 *
 * Props:
 *   level: 1 | 2 | 3
 *   questions: QuizQuestion[]
 *   next?: { href: string; label: string }   tautan ke level berikutnya, tampil kalau lulus (≥ 70%)
 */
export function Quiz({ level, questions, next }: { level: Level; questions: QuizQuestion[]; next?: { href: string; label: string } }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const progress = useProgress();
  const answered = picked.filter((p) => p !== null).length;
  const correct = picked.filter((p, i) => p === questions[i].answer).length;
  const done = answered === questions.length;
  const score = correct / questions.length;
  const passed = score >= PASS_SCORE - 1e-9;
  const best = progress.quiz[level];

  function choose(qi: number, oi: number) {
    if (picked[qi] !== null) return;
    const nextPicked = picked.slice();
    nextPicked[qi] = oi;
    setPicked(nextPicked);
    if (nextPicked.every((p) => p !== null)) {
      const right = nextPicked.filter((p, i) => p === questions[i].answer).length;
      recordQuiz(level, right / questions.length);
    }
  }

  return (
    <div className="ui-quiz">
      <p className="ui-quiz__progress" aria-live="polite">
        {done
          ? `Selesai: ${correct} dari ${questions.length} benar.`
          : `${answered} dari ${questions.length} soal terjawab. Lulus kalau minimal ${Math.ceil(PASS_SCORE * questions.length)} benar.`}
        {best !== undefined && !done ? ` Skor terbaikmu: ${fmtPct(best, 0)}.` : ''}
      </p>
      {questions.map((item, qi) => {
        const p = picked[qi];
        const isAnswered = p !== null;
        const right = p === item.answer;
        return (
          <fieldset key={qi} className="ui-quiz__q">
            <legend>
              <p className="ui-quiz__qtext">
                <span className="ui-quiz__num">{qi + 1}.</span>
                {item.q}
              </p>
            </legend>
            <div className="ui-quiz__opts">
              {item.options.map((opt, oi) => {
                let cls = 'ui-quiz__opt';
                let icon: ReactNode = null;
                if (isAnswered && oi === item.answer) {
                  cls += ' ui-quiz__opt--right';
                  icon = <CheckIcon label="Jawaban benar" />;
                } else if (isAnswered && oi === p) {
                  cls += ' ui-quiz__opt--wrong';
                  icon = <CrossIcon label="Pilihanmu, salah" />;
                }
                return (
                  <button
                    key={oi}
                    type="button"
                    className={cls}
                    disabled={isAnswered}
                    aria-pressed={p === oi}
                    onClick={() => choose(qi, oi)}
                  >
                    <span>{opt}</span>
                    {icon}
                  </button>
                );
              })}
            </div>
            {isAnswered ? (
              <p className={right ? 'ui-quiz__fb ui-quiz__fb--right' : 'ui-quiz__fb ui-quiz__fb--wrong'} aria-live="polite">
                <b>{right ? 'Benar.' : 'Belum tepat.'}</b> {item.explain}
              </p>
            ) : null}
          </fieldset>
        );
      })}
      {done ? (
        <section className="ui-quiz__score" aria-label="Skor kuis">
          <h2>
            Skormu {correct}/{questions.length} ({fmtPct(score, 0)})
          </h2>
          <p>
            {passed
              ? level < 3
                ? `Lulus. Level ${level + 1} sekarang terbuka.`
                : 'Lulus.'
              : `Butuh minimal ${fmtPct(PASS_SCORE, 0)} untuk membuka level berikutnya. Baca lagi penjelasan di tab sebelumnya, lalu ulangi.`}
          </p>
          <div className="ui-quiz__actions">
            {passed && next ? (
              <a className="ui-btn ui-btn--primary" href={next.href}>
                {next.label}
              </a>
            ) : null}
            <Button variant="secondary" onClick={() => setPicked(questions.map(() => null))}>
              Ulangi kuis
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
