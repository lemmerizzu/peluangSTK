// Tab Kuis Level 3: 5 soal numerik pilihan ganda, umpan balik per soal.
import { useEffect, useRef, useState } from 'react';
import { fmtRp, ruinProbability } from '../../../lib/math';
import { mulberry32, randomSeed, shuffle } from '../../../lib/rng';
import { bayesTree } from '../lib/bayes';
import { num, pct } from '../lib/format';
import { parlayRtp } from '../lib/parlay';
import { saveQuizScore } from '../lib/progress';

interface Q {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

function build(): Q[] {
  const rtp4 = parlayRtp([1.9, 1.9, 1.9, 1.9]);
  const bayes = bayesTree({ prior: 0.5, likeBait: 0.6, likeNormal: 0.2 }).postIfWin;
  const ruin = ruinProbability(0.486, 50, 100);
  return [
    {
      q: 'Mesin ber-RTP 96%. Kamu memutar total Rp1.000.000. Berapa rata-rata uang yang hilang?',
      options: [fmtRp(960_000), fmtRp(40_000), fmtRp(4_000), 'Rp0, karena RTP-nya tinggi'],
      answer: 1,
      why: `E[X] = (0,96 − 1) × Rp1.000.000 = −${fmtRp(40_000)}. RTP dihitung dari total yang diputar, bukan dari modal.`,
    },
    {
      q: 'Taruhan Rp5.000, lampu MENANG menyala dengan hadiah Rp2.000. Saldomu berubah berapa?',
      options: ['+Rp2.000', '+Rp7.000', '−Rp3.000', 'Rp0'],
      answer: 2,
      why: 'Rp2.000 − Rp5.000 = −Rp3.000. Ini kalah yang menyamar jadi menang (LDW).',
    },
    {
      q: 'Mix parlay 4 tim, tiap laga 50:50, odds 1,90 semua. Berapa RTP-nya?',
      options: [pct(0.95), pct(rtp4), pct(0.5 ** 4), pct(0.9)],
      answer: 1,
      why: `Kejadian bebas: (0,5 × 1,90)⁴ = 0,95⁴ = ${pct(rtp4)}. Potongan 5% ikut berlipat di tiap tim.`,
    },
    {
      q: 'P(memancing) = 0,5. P(menang awal | memancing) = 0,6, P(menang awal | normal) = 0,2. Kamu menang di awal. P(memancing | menang awal)?',
      options: ['0,5', '0,6', num(bayes, 2), '0,3'],
      answer: 2,
      why: `Bayes: (0,6 × 0,5) / (0,6 × 0,5 + 0,2 × 0,5) = 0,3 / 0,4 = ${num(bayes, 2)}. Menang di awal menaikkan peluang kamu sedang dipancing.`,
    },
    {
      q: `Peluang menang tiap ronde 0,486, modal 50 unit, berhenti di 100 unit. P(bangkrut) = ${pct(ruin)}. Kalau target dinaikkan ke 200 unit, P(bangkrut)...`,
      options: ['tetap sama', 'turun', 'naik, makin dekat ke 1', 'jadi 50%'],
      answer: 2,
      why: `Makin jauh targetnya, makin banyak ronde yang harus dilewati dengan p < 0,5. P(bangkrut) untuk N = 200 jadi ${pct(ruinProbability(0.486, 50, 200), 2)}.`,
    },
  ];
}

const SEED_KEY = 'peluangstk:l3-kuis-seed';

/** Seed urutan pilihan, stabil selama sesi browser (sessionStorage), supaya reload tidak mengacak ulang. */
function sessionSeed(): number {
  try {
    const v = window.sessionStorage.getItem(SEED_KEY);
    if (v !== null && Number.isFinite(Number(v))) return Number(v);
    const s = randomSeed();
    window.sessionStorage.setItem(SEED_KEY, String(s));
    return s;
  } catch {
    return randomSeed();
  }
}

/** Acak urutan pilihan tiap soal; indeks jawaban ikut dipetakan ulang. */
export function shuffleQuiz(qs: Q[], seed: number): Q[] {
  const rng = mulberry32(seed ^ 0x27d4eb2f);
  return qs.map((q) => {
    const order = shuffle(
      q.options.map((_, i) => i),
      rng,
    );
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
  });
}

export function Kuis({ wide }: { wide: boolean }) {
  const [qs] = useState(() => shuffleQuiz(build(), sessionSeed()));
  const [picked, setPicked] = useState<(number | null)[]>(() => qs.map(() => null));
  const [focusQ, setFocusQ] = useState<number | null>(null);
  const whyRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const answered = picked.filter((p) => p !== null).length;
  const score = picked.reduce<number>((acc, p, i) => acc + (p === qs[i].answer ? 1 : 0), 0);

  // Fokus pindah ke umpan balik soal yang baru dijawab.
  useEffect(() => {
    if (focusQ !== null) whyRefs.current[focusQ]?.focus();
  }, [focusQ]);

  // Skor disimpan (skala 0–1) begitu semua soal terjawab.
  useEffect(() => {
    if (answered === qs.length) saveQuizScore(3, score / qs.length);
  }, [answered, score, qs.length]);

  const pick = (i: number, j: number) => {
    if (picked[i] !== null) return;
    setPicked((prev) => prev.map((x, k) => (k === i && x === null ? j : x)));
    setFocusQ(i);
  };

  return (
    <div className={wide ? 'l3-kuis l3-kuis--wide' : 'l3-kuis'}>
      {qs.map((q, i) => {
        const p = picked[i];
        return (
          <fieldset key={i} className="l3-panel l3-q">
            <legend className="l3-q__title">
              {i + 1}. {q.q}
            </legend>
            <div className="l3-q__opts">
              {q.options.map((o, j) => {
                const state = p === null ? '' : j === q.answer ? ' is-right' : j === p ? ' is-wrong' : '';
                return (
                  <button key={j} type="button" className={`l3-opt${state}`} aria-pressed={p === j} aria-disabled={p !== null} onClick={() => pick(i, j)}>
                    {o}
                  </button>
                );
              })}
            </div>
            {p !== null ? (
              <p
                className={`l3-q__why ${p === q.answer ? 'is-gold' : 'is-loss'}`}
                tabIndex={-1}
                ref={(el) => {
                  whyRefs.current[i] = el;
                }}
              >
                <b>{p === q.answer ? 'Benar.' : 'Belum tepat.'}</b> <span>{q.why}</span>
              </p>
            ) : null}
          </fieldset>
        );
      })}
      <section className="l3-panel l3-score" aria-live="polite">
        <p className="l3-panel__title">
          Skor: {score}/{qs.length}
          {answered < qs.length ? ` (${qs.length - answered} soal belum dijawab)` : ''}
        </p>
        {answered === qs.length ? (
          <button
            type="button"
            className="l3-btn l3-btn--ghost"
            onClick={() => {
              setPicked(qs.map(() => null));
              setFocusQ(null);
            }}
          >
            Ulangi kuis
          </button>
        ) : null}
      </section>
    </div>
  );
}
