import { useRef, useState } from 'react';
import { ExplainCard } from '../ui/ExplainCard';
import { Button } from '../ui/Button';
import { ChevronRight } from '../ui/icons';
import { mulberry32, randomSeed } from '../../lib/rng';
import { fmtNum, fmtPct } from '../../lib/math';
import {
  COMPARE_AT,
  P_TRIPLE_SEVEN,
  fairRange,
  inFairRange,
  isTripleSeven,
  jamComparison,
  spinMany,
  type SlotTally,
  type SymbolId,
} from './logic';
import { SymbolIcon } from './Symbol';

const JAMS = ['02.00', '09.00', '14.00', '21.00'] as const;
type Jam = (typeof JAMS)[number];
const BATCHES = [1, 10, 100, 1000];
const UNLOCK_AT = 100;
const MAX_POINTS = 500;

const W = 320;
const H = 150;
const Y_MAX = 4 * P_TRIPLE_SEVEN;

function Chart({ history, spins }: { history: SlotTally[]; spins: number }) {
  const xMax = Math.max(100, spins);
  const x = (n: number) => 8 + (n / xMax) * (W - 16);
  const y = (f: number) => H - 6 - (Math.min(f, Y_MAX) / Y_MAX) * (H - 18);
  const pts = history.map((t) => `${x(t.spins).toFixed(1)},${y(t.sevens / t.spins).toFixed(1)}`).join(' ');
  const yTheory = y(P_TRIPLE_SEVEN);
  const last = history[history.length - 1];
  return (
    <div className="l1-chart mm">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={
          last
            ? `Frekuensi relatif tiga Tujuh setelah ${fmtNum(last.spins)} putaran: ${fmtPct(last.sevens / last.spins)}. Garis putus-putus: teori 1/216.`
            : 'Grafik frekuensi relatif tiga Tujuh, belum ada putaran.'
        }
      >
        <line x1="8" x2={W - 8} y1={yTheory} y2={yTheory} stroke="var(--red-pen)" strokeWidth="2" strokeDasharray="6 5" />
        <text
          x={W - 10}
          y={yTheory + 18}
          textAnchor="end"
          fontSize="12"
          fontWeight="700"
          fill="var(--red-pen)"
          fontFamily="Poppins, sans-serif"
          stroke="var(--surface)"
          strokeWidth="4"
          paintOrder="stroke"
        >
          teori 1/216 ≈ 0,46%
        </text>
        <text x="12" y="16" fontSize="11" fontWeight="600" fill="var(--ink-2)" fontFamily="Poppins, sans-serif" stroke="var(--surface)" strokeWidth="4" paintOrder="stroke">
          frekuensi relatif (atas: {fmtPct(Y_MAX)})
        </text>
        {history.length > 1 ? (
          <polyline points={pts} fill="none" stroke="var(--cobalt)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ) : null}
        {last ? <circle cx={x(last.spins)} cy={y(last.sevens / last.spins)} r="4" fill="var(--cobalt)" /> : null}
      </svg>
      <div className="l1-chart__axis">
        <span>0</span>
        <span>putaran ke-{fmtNum(xMax)}</span>
      </div>
    </div>
  );
}

export function SlotMini({ onNext }: { onNext: () => void }) {
  const seedRef = useRef(randomSeed());
  const rngRef = useRef(mulberry32(seedRef.current));
  const [tally, setTally] = useState<SlotTally>({ spins: 0, sevens: 0 });
  const [last, setLast] = useState<[SymbolId, SymbolId, SymbolId] | null>(null);
  const [history, setHistory] = useState<SlotTally[]>([]);
  const [jam, setJamState] = useState<Jam>('14.00');
  const jamRef = useRef<Jam>('14.00');
  const setJam = (j: Jam) => {
    jamRef.current = j;
    setJamState(j);
  };
  const [perJam, setPerJam] = useState<Partial<Record<Jam, SlotTally>>>({});

  // Sumber kebenaran di ref supaya klik beruntun yang cepat tidak memakai state basi.
  const live = useRef<{ tally: SlotTally; history: SlotTally[]; perJam: Partial<Record<Jam, SlotTally>> }>({
    tally: { spins: 0, sevens: 0 },
    history: [],
    perJam: {},
  });

  function spin(n: number) {
    const cur = live.current;
    const samples: SlotTally[] = [];
    const every = Math.max(1, Math.floor(n / 40));
    // [KODE INTI] Putar n kali dengan RNG berseed; jam yang dipilih TIDAK masuk ke perhitungan.
    const { tally: next, last: lastReels } = spinMany(rngRef.current, n, cur.tally, (t) => samples.push(t), every);
    let h = cur.history.concat(samples);
    while (h.length > MAX_POINTS) h = h.filter((_, i) => i % 2 === 0 || i === h.length - 1);
    const j = jamRef.current;
    const prev = cur.perJam[j] ?? { spins: 0, sevens: 0 };
    const pj = { ...cur.perJam, [j]: { spins: prev.spins + n, sevens: prev.sevens + (next.sevens - cur.tally.sevens) } };
    live.current = { tally: next, history: h, perJam: pj };
    setHistory(h);
    setTally(next);
    setLast(lastReels);
    setPerJam(pj);
  }

  const freq = tally.spins ? tally.sevens / tally.spins : 0;
  const jamRows = JAMS.filter((j) => perJam[j]);
  // Kalimat pembanding hanya kalau dua jam sudah diputar ≥ 1.000 kali: dengan putaran sedikit, beda acak terlalu besar
  // dan bisa terbaca sebagai "bukti" jam gacor.
  const cmp = jamComparison(perJam, JAMS);
  const bandar = 'Kalau sebuah situs mengubah peluang menurut jam, itu diatur bandar, bukan “gacor”, dan kamu tidak bisa tahu kapan.';
  let judol = `Pilih jam lain dan putar lagi: frekuensinya tetap berkisar di 1/216, karena mesin yang adil tidak membaca jam. Untuk membandingkan jam, putar minimal ${fmtNum(COMPARE_AT)} kali di dua jam; dengan putaran sedikit, beda acaknya masih besar. ${bandar}`;
  if (cmp) {
    const head = `Di tabelmu, jam ${cmp.low.jam} memberi ${fmtPct(cmp.low.freq)} dan jam ${cmp.high.jam} memberi ${fmtPct(cmp.high.freq)}.`;
    judol =
      cmp.outside.length === 0
        ? `${head} Semua jam yang diputar ${fmtNum(COMPARE_AT)} kali atau lebih masih di dalam rentang wajar, jadi bedanya cuma acak: mesin ini tidak membaca jam sama sekali. ${bandar}`
        : `${head} Jam ${cmp.outside.join(', ')} keluar dari rentang wajar. Itu tetap bisa terjadi karena acak: kira-kira 1 dari 20 hasil memang jatuh di luar rentang ±2 simpangan baku. Putar lagi di jam itu dan lihat frekuensinya kembali mendekati 0,46%. Mesin ini tidak membaca jam sama sekali. ${bandar}`;
  }

  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba">
        <p className="sh-hint">
          Mesin ini punya 3 gulungan, tiap gulungan berisi 6 simbol yang sama mungkin. Putar berkali-kali dan lihat seberapa sering tiga
          Tujuh keluar.
        </p>

        <div className="l1-jam" role="group" aria-label="Jam main">
          <span className="l1-jam__label">Jam main</span>
          <div className="l1-jam__opts">
            {JAMS.map((j) => (
              <button key={j} type="button" className="ui-choice" aria-pressed={jam === j} onClick={() => setJam(j)}>
                {j}
              </button>
            ))}
          </div>
        </div>

        <div className={`l1-reels${last && isTripleSeven(last) ? ' l1-reels--win' : ''}`} aria-live="polite">
          {(last ?? (['tujuh', 'tujuh', 'tujuh'] as const)).map((s, i) => (
            <span key={i} className={last ? 'l1-reel' : 'l1-reel l1-reel--idle'}>
              <SymbolIcon id={s} size={48} title={!!last} />
            </span>
          ))}
          <span className="l1-reels__sr">
            {last ? (isTripleSeven(last) ? 'Tiga Tujuh!' : 'Bukan tiga Tujuh.') : 'Belum diputar.'}
          </span>
        </div>

        <div className="l1-spins" role="group" aria-label="Putar">
          {BATCHES.map((n) => (
            <Button
              key={n}
              variant={n === 1 ? 'primary' : 'secondary'}
              aria-label={n === 1 ? undefined : `Putar ${fmtNum(n)} kali`}
              onClick={() => spin(n)}
            >
              {n === 1 ? 'Putar 1×' : `${fmtNum(n)}×`}
            </Button>
          ))}
        </div>

        <dl className="l1-stats">
          <div>
            <dt>Putaran</dt>
            <dd>{fmtNum(tally.spins)}</dd>
          </div>
          <div>
            <dt>Tiga Tujuh</dt>
            <dd>{fmtNum(tally.sevens)}</dd>
          </div>
          <div>
            <dt>Frekuensi relatif</dt>
            <dd>{tally.spins ? fmtPct(freq) : '0%'}</dd>
          </div>
        </dl>
        <Chart history={history} spins={tally.spins} />

        {jamRows.length ? (
          <div className="l1-jamwrap">
            <table className="l1-jamtable">
              <caption>Hasil per jam main</caption>
              <thead>
                <tr>
                  <th scope="col">Jam</th>
                  <th scope="col">Putaran</th>
                  <th scope="col">Tiga Tujuh</th>
                  <th scope="col">Frekuensi</th>
                  <th scope="col">Teori</th>
                  <th scope="col">Rentang wajar</th>
                </tr>
              </thead>
              <tbody>
                {jamRows.map((j) => {
                  const t = perJam[j]!;
                  const r = fairRange(t.spins);
                  const ok = inFairRange(t);
                  return (
                    <tr key={j}>
                      <th scope="row">{j}</th>
                      <td>{fmtNum(t.spins)}</td>
                      <td>{fmtNum(t.sevens)}</td>
                      <td className={ok ? undefined : 'l1-jamtable__out'}>
                        {fmtPct(t.sevens / t.spins)}
                        {ok ? null : <span className="l1-sr"> (di luar rentang wajar)</span>}
                      </td>
                      <td>{fmtPct(P_TRIPLE_SEVEN)}</td>
                      <td className="l1-jamtable__range">
                        {fmtPct(r.lo)}–<wbr />
                        {fmtPct(r.hi)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="sh-muted">
              Rentang wajar = teori ± 2 simpangan baku untuk banyaknya putaran di jam itu. Frekuensi di dalamnya masih wajar untuk hasil
              acak. Jam baru dibandingkan setelah diputar minimal {fmtNum(COMPARE_AT)} kali.
            </p>
          </div>
        ) : null}
        <p className="sh-muted">Seed RNG sesi ini: {seedRef.current}. Hasil berbeda tiap kali halaman dibuka.</p>
      </section>

      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={tally.spins >= UNLOCK_AT}
          lockText={`Penjelasannya terbuka setelah ${UNLOCK_AT} putaran. Sekarang ${fmtNum(tally.spins)}.`}
          result={`Setelah ${fmtNum(tally.spins)} putaran, tiga Tujuh keluar ${fmtNum(tally.sevens)} kali (${fmtPct(freq)}). Teorinya 1/216 ≈ ${fmtPct(P_TRIPLE_SEVEN)}.`}
          tex="P(\text{tiga Tujuh}) = \frac{1}{6}\cdot\frac{1}{6}\cdot\frac{1}{6} = \frac{1}{216}"
          meaning={`Ruang sampelnya 6 × 6 × 6 = 216 hasil yang sama mungkin, dan cuma satu yang tiga Tujuh. Frekuensi relatif k/n naik-turun di awal, lalu makin dekat ke 1/216 kalau putarannya makin banyak. Coba tekan 1.000× beberapa kali.`}
          judol={judol}
          note="Mesin ini rekaan dan seimbang: tiap simbol sama mungkin. Angka di atas hasil putaranmu sendiri."
        />
        {tally.spins >= UNLOCK_AT ? (
          <Button block className="sh-next" onClick={onNext}>
            Lanjut: kerjakan kuis
            <ChevronRight />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
