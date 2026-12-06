// Tab Bayes: "akun baru gacor". Mesin pancing atau normal dipilih acak tersembunyi,
// pengguna main 30 putaran, lalu posterior P(memancing | hasil) dihitung dan dibuka.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtRp } from '../../../lib/math';
import { randomSeed } from '../../../lib/rng';
import { analyze, CONFIG_BAIT, CONFIG_STANDARD, CONFIG_TIGHT } from '../../../lib/slot';
import { bayesTree, type BayesInput } from '../lib/bayes';
import { BAYES_BET as BET, BAYES_CAPITAL as CAPITAL, BAYES_ROUNDS as ROUNDS, pickBait, sessionPath, wonEarly } from '../lib/bayesSim';
import { num, pct, texNumT } from '../lib/format';
import { EMPIRICAL_SESSIONS, type Empirical } from '../lib/hooks';
import { ExplainCard } from '../ui/ExplainCard';

// Likelihood bawaan = perkiraan di mesin app ini setelah retune slot.ts (STANDARD 96,2%,
// BAIT 119%): dari 20.000 sesi 30 putaran (modal Rp60.000, taruhan Rp2.000), sekitar 53%
// sesi mesin pancing dan 39% sesi mesin normal berakhir di atas modal. Prior 0,4 dari brief.
export const BAYES_DEFAULT: BayesInput = { prior: 0.4, likeBait: 0.53, likeNormal: 0.39 };

interface Play {
  bait: boolean;
  path: number[];
  shown: number;
  won: boolean;
  revealed: boolean;
}

/** Arah perubahan peluang: +1 naik, −1 turun, 0 tetap (likelihood sama). */
export function bayesDirection(likeBait: number, likeNormal: number): -1 | 0 | 1 {
  if (Math.abs(likeBait - likeNormal) < 1e-9) return 0;
  return likeBait > likeNormal ? 1 : -1;
}

function Slider({ id, label, value, onChange, min = 0.01, max = 0.99, step = 0.005 }: { id: string; label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
  return (
    <div className="l3-slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{num(value, 3)}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Spark({ path, shown }: { path: number[]; shown: number }) {
  const W = 300;
  const H = 80;
  const lo = Math.min(...path, CAPITAL * 0.5);
  const hi = Math.max(...path, CAPITAL * 1.5);
  const x = (i: number) => (i / ROUNDS) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const pts = path.slice(0, shown + 1).map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" aria-hidden="true" className="mm-dark l3-spark">
      <line x1="0" y1={y(CAPITAL)} x2={W} y2={y(CAPITAL)} stroke="var(--chalk-2)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      {pts.length > 1 ? <path d={`M${pts.join(' L')}`} fill="none" stroke="var(--gold)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  );
}

// Pohon peluang. Teks ≥ 14,5 unit supaya tetap ≥ 13px saat SVG menyusut ke ±315px di HP.
// Cabang yang tidak cocok dengan hasilmu diredupkan dengan warna --chalk-2 (tanpa opacity).
function Tree({ input, won }: { input: BayesInput; won: boolean | null }) {
  const t = bayesTree(input);
  const leaves = [
    { y: 26, label: 'Menang', p: input.likeBait, joint: t.baitWin, win: true },
    { y: 78, label: 'Kalah', p: 1 - input.likeBait, joint: t.baitLose, win: false },
    { y: 140, label: 'Menang', p: input.likeNormal, joint: t.normalWin, win: true },
    { y: 192, label: 'Kalah', p: 1 - input.likeNormal, joint: t.normalLose, win: false },
  ];
  const mids = [
    { y: 52, label: 'Pancing', p: input.prior },
    { y: 166, label: 'Normal', p: 1 - input.prior },
  ];
  const hit = (w: boolean) => won !== null && w === won;
  const dim = (w: boolean) => won !== null && w !== won;
  return (
    <svg
      viewBox="0 0 340 220"
      width="100%"
      className="l3-tree"
      role="img"
      aria-label={`Pohon peluang. Pancing ${num(input.prior, 3)}, normal ${num(1 - input.prior, 3)}. Peluang gabungan: pancing dan menang ${num(t.baitWin, 3)}, normal dan menang ${num(t.normalWin, 3)}.`}
    >
      {mids.map((m, mi) => (
        <g key={m.label}>
          <line x1="12" y1="109" x2="80" y2={m.y} stroke="var(--chalk-2)" strokeWidth="1.5" />
          <text x="84" y={m.y - 2} className="l3-tree__node">
            {m.label}
          </text>
          <text x="84" y={m.y + 16} className="l3-tree__p">
            {num(m.p, 3)}
          </text>
          {leaves.slice(mi * 2, mi * 2 + 2).map((l) => (
            <g key={l.y}>
              <line x1="150" y1={m.y} x2="194" y2={l.y} stroke={hit(l.win) ? 'var(--gold)' : 'var(--chalk-2)'} strokeWidth={hit(l.win) ? 3 : 1.5} />
              <text x="200" y={l.y - 2} className={dim(l.win) ? 'l3-tree__node is-dim' : 'l3-tree__node'}>
                {l.label} <tspan className="l3-tree__p">{num(l.p, 3)}</tspan>
              </text>
              <text x="200" y={l.y + 16} className={hit(l.win) ? 'l3-tree__joint is-on' : 'l3-tree__joint'}>
                gabungan {num(l.joint, 3)}
              </text>
            </g>
          ))}
        </g>
      ))}
      <circle cx="8" cy="109" r="5" fill="var(--chalk)" />
    </svg>
  );
}

export function Bayes({ input, setInput, emp, wide }: { input: BayesInput; setInput: (i: BayesInput) => void; emp: Empirical | null; wide: boolean }) {
  const [play, setPlay] = useState<Play | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
    },
    [],
  );

  const start = () => {
    if (timer.current) window.clearInterval(timer.current);
    const seed = randomSeed();
    const bait = pickBait(seed, input.prior);
    const path = sessionPath(bait ? CONFIG_BAIT : CONFIG_STANDARD, seed);
    const won = wonEarly(path);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setPlay({ bait, path, shown: reduce ? ROUNDS : 0, won, revealed: false });
    if (reduce) return;
    timer.current = window.setInterval(() => {
      setPlay((p) => {
        if (!p) return p;
        if (p.shown >= ROUNDS) {
          if (timer.current) window.clearInterval(timer.current);
          timer.current = null;
          return p;
        }
        return { ...p, shown: p.shown + 1 };
      });
    }, 45);
  };

  const done = !!play && play.shown >= ROUNDS;
  const t = bayesTree(input);
  const post = done ? (play!.won ? t.postIfWin : t.postIfLose) : null;
  const rtp = useMemo(() => ({ bait: analyze(CONFIG_BAIT).rtp, std: analyze(CONFIG_STANDARD).rtp, tight: analyze(CONFIG_TIGHT).rtp }), []);

  const tryPanel = (
    <section className="l3-panel" aria-label="Coba">
      <p className="l3-panel__title">Situs baru, akunmu baru</p>
      <p className="l3-panel__text">
        Sebelum main, kamu menduga situs ini memancing member baru dengan peluang tertentu. Geser angkanya, lalu main {ROUNDS} putaran. Mesinnya dipilih acak: pancing atau normal, dan disembunyikan.
      </p>
      <Slider id="l3-prior" label="P(situs memancing)" value={input.prior} onChange={(v) => setInput({ ...input, prior: v })} />
      <Slider id="l3-lb" label="P(menang awal | memancing)" value={input.likeBait} onChange={(v) => setInput({ ...input, likeBait: v })} />
      <Slider id="l3-ln" label="P(menang awal | normal)" value={input.likeNormal} onChange={(v) => setInput({ ...input, likeNormal: v })} />
      <div className="l3-callout">
        {emp ? (
          <>
            <p>
              Cek di mesin app ini ({EMPIRICAL_SESSIONS.toLocaleString('id-ID')} sesi simulasi per mesin): untung setelah {ROUNDS} putaran terjadi di {pct(emp.bait)} sesi mesin pancing dan {pct(emp.normal)} sesi mesin normal.
            </p>
            <button type="button" className="l3-btn l3-btn--ghost" onClick={() => setInput({ ...input, likeBait: Math.min(0.99, Math.max(0.01, emp.bait)), likeNormal: Math.min(0.99, Math.max(0.01, emp.normal)) })}>
              Pakai angka simulasi
            </button>
          </>
        ) : (
          <p>Menghitung likelihood di mesin app ini ({EMPIRICAL_SESSIONS.toLocaleString('id-ID')} sesi simulasi per mesin)…</p>
        )}
      </div>
      <div className="l3-row-between">
        <p className="l3-fine">
          Modal {fmtRp(CAPITAL)}, taruhan {fmtRp(BET)}. "Menang awal" = saldo di atas modal setelah {ROUNDS} putaran.
        </p>
        <button type="button" className="l3-btn l3-btn--gold" onClick={start} disabled={!!play && !done}>
          {play ? `Main ${ROUNDS} putaran lagi` : `Main ${ROUNDS} putaran`}
        </button>
      </div>
      {play ? (
        <div className="l3-play">
          <Spark path={play.path} shown={play.shown} />
          <p className="l3-panel__text">
            Putaran {play.shown}/{ROUNDS}. Saldo {fmtRp(play.path[play.shown])}.
          </p>
        </div>
      ) : null}
      {/* Pembaca layar hanya diberi tahu hasil akhir, bukan tiap putaran animasi. */}
      <p className="l3-panel__text" aria-live="polite">
        {done ? <b className={play!.won ? 'is-gold' : 'is-loss'}>{play!.won ? `Kamu menang di awal: saldo ${fmtRp(play!.path[ROUNDS])}.` : `Kamu kalah di awal: saldo ${fmtRp(play!.path[ROUNDS])}.`}</b> : null}
      </p>
      <Tree input={input} won={done ? play!.won : null} />
      {done ? (
        <div className="l3-post">
          <p className="l3-post__k">P(memancing | {play!.won ? 'menang awal' : 'kalah awal'})</p>
          <p className="l3-post__v">{num(post!, 3)}</p>
          {play!.revealed ? (
            <p className={`l3-post__reveal ${play!.bait ? 'is-loss' : ''}`}>
              Mesinmu tadi: {play!.bait ? `mesin pancing (RTP ${pct(rtp.bait)})` : `mesin normal (RTP ${pct(rtp.std)})`}.
            </p>
          ) : (
            <button type="button" className="l3-btn l3-btn--xray" onClick={() => setPlay({ ...play!, revealed: true })}>
              Buka mesinnya
            </button>
          )}
        </div>
      ) : null}
    </section>
  );

  const won = done ? play!.won : true;
  const pB = num(input.prior, 3);
  const lB = won ? input.likeBait : 1 - input.likeBait;
  const lN = won ? input.likeNormal : 1 - input.likeNormal;
  const ev = won ? 'M' : 'K';
  const evWord = won ? 'Menang di awal' : 'Kalah di awal';
  const dir = bayesDirection(lB, lN);
  let meaning: string;
  if (dir > 0) {
    meaning = `${evWord} lebih mungkin terjadi di situs pancingan (${num(lB, 3)}) daripada di situs normal (${num(lN, 3)}), jadi peluang kamu sedang dipancing naik.${won ? ' Kemenangan awal justru tanda kamu sedang dipancing, bukan bukti kamu hoki.' : ''}`;
  } else if (dir < 0) {
    meaning = `${evWord} lebih jarang terjadi di situs pancingan (${num(lB, 3)}) daripada di situs normal (${num(lN, 3)}), jadi peluang kamu sedang dipancing turun.${won ? '' : ' Tapi turun bukan berarti aman: mesin normal pun tetap mengambil bagian bandar.'}`;
  } else {
    meaning = `Peluang ${won ? 'menang' : 'kalah'} di awal sama di dua situs (${num(lB, 3)}), jadi hasilmu tidak membawa informasi apa pun: posterior sama dengan prior.`;
  }
  const explain = (
    <ExplainCard
      world="casino"
      unlocked={done}
      lockText={`Penjelasannya terbuka setelah kamu main ${ROUNDS} putaran.`}
      result={
        done
          ? dir === 0
            ? `Kamu ${won ? 'menang' : 'kalah'} di ${ROUNDS} putaran awal. Peluang situs ini memancing tidak berubah: tetap ${pB}.`
            : `Kamu ${won ? 'menang' : 'kalah'} di ${ROUNDS} putaran awal. Peluang situs ini memancing ${dir > 0 ? 'naik' : 'turun'} dari ${pB} jadi ${num(post!, 3)}.`
          : ''
      }
      tex={
        done
          ? `\\begin{aligned}P(B \\mid ${ev}) &= \\frac{P(${ev} \\mid B)\\,P(B)}{P(${ev})}\\\\ &=\\frac{${texNumT(lB)} \\times ${texNumT(input.prior)}}{${texNumT(lB)} \\times ${texNumT(input.prior)} + ${texNumT(lN)} \\times ${texNumT(1 - input.prior)}}\\\\ &= ${texNumT(post!)}\\end{aligned}`
          : undefined
      }
      meaning={`B = situs memancing, N = normal, ${ev} = ${won ? 'menang' : 'kalah'} awal. ${meaning} Penyebut P(${ev}) = ${num(won ? t.pWin : t.pLose, 3)} adalah jumlah dua daun pohon yang cocok dengan hasilmu (hukum peluang total).`}
      judol={`Pola "akun baru gacor" yang dimodelkan app ini: gulungan dilonggarkan untuk member baru, lalu diketatkan lagi setelah kamu deposit lebih besar. RTP mesin di app ini: pancing ${pct(rtp.bait)}, normal ${pct(rtp.std)}, ketat ${pct(rtp.tight)}. Dari luar, kamu tidak bisa melihat mesin mana yang sedang kamu mainkan.`}
    />
  );

  return wide ? (
    <div className="l3-two">
      <div className="l3-stack">{tryPanel}</div>
      <div className="l3-stack">{explain}</div>
    </div>
  ) : (
    <div className="l3-stack">
      {tryPanel}
      {explain}
    </div>
  );
}
