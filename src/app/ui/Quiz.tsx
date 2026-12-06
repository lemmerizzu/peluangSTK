import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { PASS_SCORE, isUnlockedIn, recordQuiz, useProgress, type Level } from '../progress';
import { fmtPct } from '../../lib/math';
import { Button } from './Button';
import { CheckIcon, CrossIcon } from './icons';
import { countCorrect, pickAnswer, quizOutcome } from './quizLogic';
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
 * Aksesibilitas: opsi yang sudah dijawab memakai aria-disabled (tetap bisa difokus), fokus pindah ke umpan balik
 * soal itu, dan tiap soal punya satu live region yang selalu terpasang.
 *
 * Props:
 *   level: 1 | 2 | 3
 *   questions: QuizQuestion[]
 *   next?: { href: string; label: string }   tautan ke level berikutnya, tampil kalau lulus (≥ 70%)
 */
export function Quiz({ level, questions, next }: { level: Level; questions: QuizQuestion[]; next?: { href: string; label: string } }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const progress = useProgress();
  const uid = useId();
  const pendingFocus = useRef<string | null>(null);
  const answered = picked.filter((p) => p !== null).length;
  const correct = countCorrect(
    picked,
    questions.map((q) => q.answer),
  );
  const done = answered === questions.length;
  const score = correct / questions.length;
  const best = progress.quiz[level];
  const nextOpen = level < 3 ? isUnlockedIn(progress, level + 1) : false;
  const outcome = quizOutcome({ level, score, best, nextOpen, passScore: PASS_SCORE });
  const fbId = (qi: number) => `${uid}-fb-${qi}`;
  const topId = `${uid}-top`;

  // Simpan skor dari hasil state (bukan dari closure klik). recordQuiz menyimpan skor terbaik, jadi aman dipanggil ulang.
  useEffect(() => {
    if (done) recordQuiz(level, score);
  }, [done, level, score]);

  useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    document.getElementById(id)?.focus();
  });

  function choose(qi: number, oi: number) {
    if (picked[qi] !== null) return;
    pendingFocus.current = fbId(qi);
    setPicked((prev) => pickAnswer(prev, qi, oi));
  }

  function restart() {
    pendingFocus.current = topId;
    setPicked(questions.map(() => null));
  }

  return (
    <div className="ui-quiz">
      <p className="ui-quiz__progress" id={topId} tabIndex={-1} aria-live="polite">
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
                    aria-disabled={isAnswered || undefined}
                    aria-pressed={p === oi}
                    onClick={() => choose(qi, oi)}
                  >
                    <span>{opt}</span>
                    {icon}
                  </button>
                );
              })}
            </div>
            {/* Live region selalu terpasang supaya umpan balik yang baru muncul diumumkan. */}
            <div className="ui-quiz__live" aria-live="polite">
              {isAnswered ? (
                <p
                  id={fbId(qi)}
                  tabIndex={-1}
                  className={right ? 'ui-quiz__fb ui-quiz__fb--right' : 'ui-quiz__fb ui-quiz__fb--wrong'}
                >
                  <b>{right ? 'Benar.' : 'Belum tepat.'}</b> {item.explain}
                </p>
              ) : null}
            </div>
          </fieldset>
        );
      })}
      {done ? (
        <section className="ui-quiz__score" aria-label="Skor kuis">
          <h2>
            Skormu {correct}/{questions.length} ({fmtPct(score, 0)})
          </h2>
          <p>{outcome.message}</p>
          <div className="ui-quiz__actions">
            {nextOpen && next ? (
              <a className="ui-btn ui-btn--primary" href={next.href}>
                {next.label}
              </a>
            ) : null}
            <Button variant="secondary" onClick={restart}>
              Ulangi kuis
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
