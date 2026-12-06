// Tab Jadi bandar: atur isi gulungan, RTP eksak dihitung live dengan analyze(),
// lalu "Buka kasino" mensimulasikan 1.000 pemain di mesin buatanmu.
import { useMemo, useState } from 'react';
import { fmtRp } from '../../../lib/math';
import {
  analyze,
  ALL_SYMS,
  CONFIG_BAIT,
  CONFIG_STANDARD,
  CONFIG_TIGHT,
  LINE_SYMS,
  stripLength,
  SYM_NAME,
  type SlotConfig,
  type Sym,
} from '../../../lib/slot';
import { pct, rpShort, texPct, texRp } from '../lib/format';
import { CROWD_DEFAULT, type CrowdRunner } from '../lib/hooks';
import { RtpBreakdown } from '../parts/RtpBreakdown';
import { Stepper } from '../parts/Stepper';
import { SymbolIcon } from '../parts/SymbolIcon';
import { ExplainCard } from '../../ui';
import { CrowdStats, RunButton } from './Pemain';

type Counts = Record<Sym, number>[];
const PRESETS: { id: string; label: string; cfg: SlotConfig }[] = [
  { id: 'std', label: 'Standar', cfg: CONFIG_STANDARD },
  { id: 'bait', label: 'Pancing', cfg: CONFIG_BAIT },
  { id: 'tight', label: 'Ketat', cfg: CONFIG_TIGHT },
];
const MAX_LINE = 20;

const clone = (c: Counts): Counts => c.map((r) => ({ ...r }));
const same = (a: Counts, b: Counts) => a.every((r, i) => ALL_SYMS.every((s) => r[s] === b[i][s]));

function others(r: Record<Sym, number>) {
  return LINE_SYMS.reduce((acc, s) => acc + r[s], 0);
}

// [KODE INTI] Batas isi gulungan: petir maksimal setengah dari simbol lain (3·petir ≤ panjang strip)
// supaya buildStrips bisa memberi jarak ≥ 3 dan analyze() tetap eksak; panjang strip minimal 3.
function canChange(r: Record<Sym, number>, s: Sym, d: number): boolean {
  const v = r[s] + d;
  if (v < 0) return false;
  if (s === 'BOLT') return 2 * v <= others(r);
  if (v > MAX_LINE) return false;
  const o = others(r) + d;
  return o >= 3 && 2 * r.BOLT <= o;
}

export function Bandar({ crowd, wide }: { crowd: CrowdRunner; wide: boolean }) {
  const [counts, setCounts] = useState<Counts>(() => clone(CONFIG_STANDARD.counts));
  const [reel, setReel] = useState(0);
  const cfg = useMemo<SlotConfig>(() => ({ ...CONFIG_STANDARD, counts: clone(counts) }), [counts]);
  const a = useMemo(() => analyze(cfg), [cfg]);
  const preset = PRESETS.find((p) => same(p.cfg.counts, counts));
  const s = crowd.result;
  const ranCounts = crowd.cfg?.counts;
  const stale = !!s && !!ranCounts && !same(ranCounts, counts);
  const ranA = useMemo(() => (crowd.cfg ? analyze(crowd.cfg) : null), [crowd.cfg]);

  const change = (sym: Sym, d: number) => {
    const next = clone(counts);
    if (!canChange(next[reel], sym, d)) return;
    next[reel][sym] += d;
    setCounts(next);
  };

  const r = counts[reel];
  const L = stripLength(r);

  const editor = (
    <section className="l3-panel" aria-label="Atur mesin">
      <p className="l3-panel__title">Isi gulungan mesinmu</p>
      <div className="l3-seg" role="group" aria-label="Preset">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className="l3-seg__btn" aria-pressed={preset?.id === p.id} onClick={() => setCounts(clone(p.cfg.counts))}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="l3-seg l3-seg--reels" role="group" aria-label="Pilih gulungan">
        {counts.map((c, i) => (
          <button key={i} type="button" className="l3-seg__btn" aria-pressed={reel === i} onClick={() => setReel(i)}>
            <span>Gul. {i + 1}</span>
            <small>{stripLength(c)} simbol</small>
          </button>
        ))}
      </div>
      <ul className="l3-symrows">
        {ALL_SYMS.map((sym) => (
          <li key={sym} className="l3-symrow">
            <span className="l3-symrow__icon">
              <SymbolIcon sym={sym} />
            </span>
            <span className="l3-symrow__name">
              {SYM_NAME[sym]}
              <small>
                {sym === 'BOLT'
                  ? `P(terlihat) ${pct(Math.min(1, (3 * r.BOLT) / L))}`
                  : `3/4/5 simbol: ${CONFIG_STANDARD.pays[sym as Exclude<Sym, 'BOLT'>].map((x) => `×${x.toLocaleString('id-ID')}`).join(' / ')}`}
              </small>
            </span>
            <Stepper
              compact
              label={`${SYM_NAME[sym]} di gulungan ${reel + 1}`}
              value={r[sym]}
              onDec={() => change(sym, -1)}
              onInc={() => change(sym, 1)}
              canDec={canChange(r, sym, -1)}
              canInc={canChange(r, sym, 1)}
            />
          </li>
        ))}
      </ul>
    </section>
  );

  const live = (
    <section className="l3-panel" aria-label="RTP mesinmu" aria-live="polite">
      <div className="l3-bigrow">
        <div>
          <p className="l3-panel__sub">RTP eksak</p>
          <p className={`l3-big ${a.rtp > 1 ? 'is-loss' : 'is-gold'}`}>{pct(a.rtp, 2)}</p>
        </div>
        <div>
          <p className="l3-panel__sub">{a.houseEdge >= 0 ? 'Bagian bandar' : 'Bandar rugi'}</p>
          <p className={`l3-big ${a.houseEdge < 0 ? 'is-loss' : ''}`}>{pct(Math.abs(a.houseEdge), 2)}</p>
        </div>
      </div>
      <p className="l3-panel__text">
        Dua petir {pct(a.scatterDist[2])} per putaran, tiga petir atau lebih {pct(a.pFreeSpins, 2)}.
      </p>
    </section>
  );

  const openCasino = (
    <section className="l3-panel" aria-label="Buka kasino">
      <p className="l3-panel__title">Buka kasino</p>
      <p className="l3-panel__text">
        {CROWD_DEFAULT.players.toLocaleString('id-ID')} pemain datang dengan modal {fmtRp(CROWD_DEFAULT.capital)}, taruhan {fmtRp(CROWD_DEFAULT.bet)}, maks. {CROWD_DEFAULT.maxRounds.toLocaleString('id-ID')} putaran.
      </p>
      <RunButton crowd={crowd} label={s ? 'Buka kasino lagi' : 'Buka kasino'} onRun={() => crowd.run(cfg)} />
      {s && ranA ? (
        <>
          <div className="l3-bigrow">
            <div>
              <p className="l3-panel__sub">{s.houseProfit >= 0 ? 'Laba bandar' : 'Bandar rugi'}</p>
              <p className={`l3-big ${s.houseProfit >= 0 ? 'is-gold' : 'is-loss'}`}>{rpShort(Math.abs(s.houseProfit))}</p>
            </div>
            <div>
              <p className="l3-panel__sub">Total diputar</p>
              <p className="l3-big">{rpShort(s.totalWagered)}</p>
            </div>
          </div>
          <CrowdStats s={s} />
          <p className="l3-fine" title={`seed ${s.seed}`} data-seed={s.seed}>
            Mesin RTP {pct(ranA.rtp, 2)}. {stale ? 'Isi gulungan sudah berubah. Buka kasino lagi untuk hasil terbaru.' : ''}
          </p>
        </>
      ) : null}
    </section>
  );

  const explain =
    s && ranA ? (
      <ExplainCard
        world="casino"
        unlocked
        lockText=""
        result={`Kasinomu ${s.houseProfit >= 0 ? 'untung' : 'rugi'} ${fmtRp(Math.abs(s.houseProfit))} dari ${s.players.toLocaleString('id-ID')} pemain.`}
        tex={`\\begin{aligned}\\text{laba bandar} &= \\textstyle\\sum \\text{taruhan} - \\sum \\text{hadiah}\\\\ &\\approx (1-\\text{RTP}) \\times \\textstyle\\sum \\text{taruhan}\\\\ &= ${texPct(ranA.houseEdge, 2)} \\times ${texRp(s.totalWagered)}\\\\ &= ${texRp(ranA.houseEdge * s.totalWagered)}\\end{aligned}`}
        meaning={
          ranA.houseEdge >= 0
            ? `Kamu tidak perlu menipu satu putaran pun. Cukup atur berapa kali tiap simbol muncul di gulungan; peluangnya bekerja sendiri. Makin banyak uang diputar, laba nyatanya makin dekat ke ${pct(ranA.houseEdge, 2)} × total taruhan.`
            : `Mesinmu membayar lebih dari yang masuk, jadi bandar rugi ${pct(-ranA.houseEdge, 2)} dari tiap rupiah taruhan. Makin banyak uang diputar, ruginya makin pasti. Bandar sungguhan hanya memasang mesin begini sebentar, sebagai umpan.`
        }
        judol="Pemain tidak bisa melihat isi gulungan. Situs judol bebas mengganti angka ini kapan saja, termasuk melonggarkannya untuk akun baru lalu mengetatkannya."
      />
    ) : (
      <ExplainCard world="casino" unlocked={false} lockText="Penjelasannya terbuka setelah kasinomu buka dan 1.000 pemain selesai main." result="" meaning="" judol="" />
    );

  return wide ? (
    <div className="l3-two">
      <div className="l3-stack">{editor}</div>
      <div className="l3-stack">
        {live}
        <RtpBreakdown a={a} title="Rincian RTP mesinmu" />
        {openCasino}
        {explain}
      </div>
    </div>
  ) : (
    <div className="l3-stack">
      {/* HP: angka RTP menempel di atas saat menggulir editor, supaya perubahannya langsung terlihat. */}
      <div className="l3-stack l3-bandar-edit">
        {live}
        {editor}
      </div>
      <RtpBreakdown a={a} title="Rincian RTP mesinmu" />
      {openCasino}
      {explain}
    </div>
  );
}
