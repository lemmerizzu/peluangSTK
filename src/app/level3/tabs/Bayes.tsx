// Tab Bayes: "akun baru gacor". Mesin pancing atau normal dipilih acak tersembunyi,
// pengguna main 30 putaran, lalu posterior P(memancing | hasil) dihitung dan dibuka.
import { useEffect, useRef, useState } from 'react';
import { fmtRp } from '../../../lib/math';
import { mulberry32, randomSeed } from '../../../lib/rng';
import { analyze, buildStrips, CONFIG_BAIT, CONFIG_STANDARD, CONFIG_TIGHT, playRound, type SlotConfig } from '../../../lib/slot';
import { bayesTree, type BayesInput } from '../lib/bayes';
import { num, pct, texNum } from '../lib/format';
import { ExplainCard } from '../ui/ExplainCard';

export const BAYES_DEFAULT: BayesInput = { prior: 0.4, likeBait: 0.6, likeNormal: 0.165 };
const ROUNDS = 30;
const CAPITAL = 60_000;
const BET = 2000;

interface Play {
  bait: boolean;
  path: number[];
  shown: number;
  won: boolean;
  revealed: boolean;
}

function session(cfg: SlotConfig, seed: number): number[] {
  const strips = buildStrips(cfg, seed);
  const rng = mulberry32(seed ^ 0x2545f491);
  const path = [CAPITAL];
  let bal = CAPITAL;
  for (let i = 0; i < ROUNDS; i++) {
    const r = playRound(cfg, strips, BET, rng);
    bal += r.total - BET;
    path.push(bal);
  }
  return path;
}

/** Perkiraan likelihood di mesin app ini: P(untung setelah 30 putaran) dari simulasi. */
function empirical(cfg: SlotConfig, n: number, seed: number): number {
  const strips = buildStrips(cfg, seed);
  const rng = mulberry32(seed);
  let wins = 0;
  for (let k = 0; k < n; k++) {
    let bal = CAPITAL;
    for (let i = 0; i < ROUNDS; i++) bal += playRound(cfg, strips, BET, rng).total - BET;
    if (bal > CAPITAL) wins++;
  }
  return wins / n;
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
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={`Saldo setelah ${shown} putaran: ${fmtRp(path[shown])}`} className="mm-dark l3-spark">
      <line x1="0" y1={y(CAPITAL)} x2={W} y2={y(CAPITAL)} stroke="var(--chalk-2)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      {pts.length > 1 ? <path d={`M${pts.join(' L')}`} fill="none" stroke="var(--gold)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  );
}

function Tree({ input, won }: { input: BayesInput; won: boolean | null }) {
  const t = bayesTree(input);
  const leaves = [
    { y: 26, label: 'Menang', p: input.likeBait, joint: t.baitWin, win: true },
    { y: 78, label: 'Kalah', p: 1 - input.likeBait, joint: t.baitLose, win: false },
    { y: 134, label: 'Menang', p: input.likeNormal, joint: t.normalWin, win: true },
    { y: 186, label: 'Kalah', p: 1 - input.likeNormal, joint: t.normalLose, win: false },
  ];
  const mids = [
    { y: 52, label: 'Pancing', p: input.prior },
    { y: 160, label: 'Normal', p: 1 - input.prior },
  ];
  const on = (w: boolean) => won === null || won === w;
  return (
    <svg viewBox="0 0 340 212" width="100%" className="l3-tree" role="img" aria-label={`Pohon peluang. Pancing ${num(input.prior, 3)}, normal ${num(1 - input.prior, 3)}. Peluang gabungan: pancing dan menang ${num(t.baitWin, 3)}, normal dan menang ${num(t.normalWin, 3)}.`}>
      {mids.map((m, mi) => (
        <g key={m.label}>
          <line x1="14" y1="106" x2="104" y2={m.y} stroke="var(--chalk-2)" strokeWidth="1.5" />
          <text x="52" y={(106 + m.y) / 2 + (mi ? 16 : -8)} className="l3-tree__p">{num(m.p, 3)}</text>
          <text x="108" y={m.y + 5} className="l3-tree__node">{m.label}</text>
          {leaves.slice(mi * 2, mi * 2 + 2).map((l) => (
            <g key={l.y} opacity={on(l.win) ? 1 : 0.45}>
              <line x1="166" y1={m.y} x2="214" y2={l.y} stroke={won !== null && l.win === won ? 'var(--gold)' : 'var(--chalk-2)'} strokeWidth={won !== null && l.win === won ? 3 : 1.5} />
              <text x="174" y={(m.y + l.y) / 2 + (l.y < m.y ? -6 : 14)} className="l3-tree__p">{num(l.p, 3)}</text>
              <text x="218" y={l.y + 5} className="l3-tree__node">{l.label}</text>
              <text x="336" y={l.y + 5} textAnchor="end" className={won !== null && l.win === won ? 'l3-tree__joint is-on' : 'l3-tree__joint'}>
                {num(l.joint, 3)}
              </text>
            </g>
          ))}
        </g>
      ))}
      <circle cx="10" cy="106" r="5" fill="var(--chalk)" />
    </svg>
  );
}

export function Bayes({ input, setInput, wide }: { input: BayesInput; setInput: (i: BayesInput) => void; wide: boolean }) {
  const [play, setPlay] = useState<Play | null>(null);
  const [emp, setEmp] = useState<{ bait: number; normal: number } | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    // Ditunda sebentar supaya tidak menahan render pertama (±120 ribu putaran).
    const id = window.setTimeout(() => setEmp({ bait: empirical(CONFIG_BAIT, 2000, 101), normal: empirical(CONFIG_STANDARD, 2000, 202) }), 300);
    return () => {
      window.clearTimeout(id);
      if (timer.current) window.clearInterval(timer.current);
    };
  }, []);

  const start = () => {
    if (timer.current) window.clearInterval(timer.current);
    const seed = randomSeed();
    // [KODE INTI] Mesin dipilih acak sesuai prior: dengan peluang P(memancing), kamu
    // mendapat mesin pancing (gulungan longgar); sisanya mesin normal. Pilihannya disembunyikan.
    const bait = mulberry32(seed)() < input.prior;
    const path = session(bait ? CONFIG_BAIT : CONFIG_STANDARD, seed);
    const won = path[ROUNDS] > CAPITAL;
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
  const rtpBait = analyze(CONFIG_BAIT).rtp;
  const rtpTight = analyze(CONFIG_TIGHT).rtp;
  const rtpStd = analyze(CONFIG_STANDARD).rtp;

  const tryPanel = (
    <section className="l3-panel" aria-label="Coba">
      <p className="l3-panel__title">Situs baru, akunmu baru</p>
      <p className="l3-panel__text">
        Sebelum main, kamu menduga situs ini memancing member baru dengan peluang tertentu. Geser angkanya, lalu main {ROUNDS} putaran. Mesinnya dipilih acak: pancing atau normal, dan disembunyikan.
      </p>
      <Slider id="l3-prior" label="P(situs memancing)" value={input.prior} onChange={(v) => setInput({ ...input, prior: v })} />
      <Slider id="l3-lb" label="P(menang awal | memancing)" value={input.likeBait} onChange={(v) => setInput({ ...input, likeBait: v })} />
      <Slider id="l3-ln" label="P(menang awal | normal)" value={input.likeNormal} onChange={(v) => setInput({ ...input, likeNormal: v })} />
      {emp ? (
        <div className="l3-callout">
          <p>
            Cek di mesin app ini (2.000 sesi simulasi): untung setelah {ROUNDS} putaran terjadi di {pct(emp.bait)} sesi mesin pancing dan {pct(emp.normal)} sesi mesin normal.
          </p>
          <button type="button" className="l3-btn l3-btn--ghost" onClick={() => setInput({ ...input, likeBait: Math.min(0.99, Math.max(0.01, emp.bait)), likeNormal: Math.min(0.99, Math.max(0.01, emp.normal)) })}>
            Pakai angka simulasi
          </button>
        </div>
      ) : null}
      <div className="l3-row-between">
        <p className="l3-fine">
          Modal {fmtRp(CAPITAL)}, taruhan {fmtRp(BET)}. "Menang awal" = saldo di atas modal setelah {ROUNDS} putaran.
        </p>
        <button type="button" className="l3-btn l3-btn--gold" onClick={start} disabled={!!play && !done}>
          {play ? `Main ${ROUNDS} putaran lagi` : `Main ${ROUNDS} putaran`}
        </button>
      </div>
      {play ? (
        <div className="l3-play" aria-live="polite">
          <Spark path={play.path} shown={play.shown} />
          <p className="l3-panel__text">
            Putaran {play.shown}/{ROUNDS}. Saldo {fmtRp(play.path[play.shown])}.
            {done ? <b className={play.won ? ' is-gold' : ' is-loss'}>{play.won ? ' Kamu menang di awal.' : ' Kamu kalah di awal.'}</b> : null}
          </p>
        </div>
      ) : null}
      <Tree input={input} won={done ? play!.won : null} />
      {done ? (
        <div className="l3-post">
          <p className="l3-post__k">P(memancing | {play!.won ? 'menang awal' : 'kalah awal'})</p>
          <p className="l3-post__v">{num(post!, 3)}</p>
          {play!.revealed ? (
            <p className={`l3-post__reveal ${play!.bait ? 'is-loss' : ''}`}>
              Mesinmu tadi: {play!.bait ? `mesin pancing (RTP ${pct(rtpBait)})` : `mesin normal (RTP ${pct(rtpStd)})`}.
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
  const explain = (
    <ExplainCard
      world="casino"
      unlocked={done}
      lockText={`Penjelasannya terbuka setelah kamu main ${ROUNDS} putaran.`}
      result={
        done
          ? `Kamu ${won ? 'menang' : 'kalah'} di ${ROUNDS} putaran awal. Peluang situs ini memancing ${post! > input.prior ? 'naik' : 'turun'} dari ${pB} jadi ${num(post!, 3)}.`
          : ''
      }
      tex={
        done
          ? `\\begin{aligned}P(B \\mid ${ev}) &= \\frac{P(${ev} \\mid B)\\,P(B)}{P(${ev})}\\\\ &=\\frac{${texNum(lB, 3)} \\times ${texNum(input.prior, 3)}}{${texNum(lB, 3)} \\times ${texNum(input.prior, 3)} + ${texNum(lN, 3)} \\times ${texNum(1 - input.prior, 3)}}\\\\ &= ${texNum(post!, 3)}\\end{aligned}`
          : undefined
      }
      meaning={`${
        won
          ? `B = situs memancing, N = normal, M = menang awal. Menang di awal lebih mungkin terjadi di situs pancingan (${num(input.likeBait, 3)}) daripada di situs normal (${num(input.likeNormal, 3)}). Jadi kemenangan awal justru bukti kamu sedang dipancing, bukan bukti kamu hoki.`
          : `B = situs memancing, N = normal, K = kalah awal. Kalah di awal lebih jarang terjadi di situs pancingan, jadi peluangnya turun. Tapi turun bukan berarti aman: mesin normal pun tetap mengambil bagian bandar.`
      } Penyebut P(${ev}) = ${num(won ? t.pWin : t.pLose, 3)} adalah jumlah dua daun pohon yang cocok dengan hasilmu (hukum peluang total).`}
      judol={`Pola "akun baru gacor": gulungan dilonggarkan untuk member baru, lalu diketatkan setelah kamu deposit lebih besar. Di app ini mesin pancing ber-RTP ${pct(rtpBait)}, mesin normal ${pct(rtpStd)}, dan mesin ketat ${pct(rtpTight)}.`}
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
