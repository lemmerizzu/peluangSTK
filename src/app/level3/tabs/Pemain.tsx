// Tab 1.000 pemain: Monte Carlo di mesin standar, lalu E[X] dan gambler's ruin.
import { fmtRp, ruinProbability } from '../../../lib/math';
import { CONFIG_STANDARD, type Analysis } from '../../../lib/slot';
import type { CrowdSummary } from '../lib/crowd';
import { num, pct, rpShort, texNum, texPct, texRp } from '../lib/format';
import { CROWD_DEFAULT, type CrowdRunner } from '../lib/hooks';
import { Histogram } from '../parts/Histogram';
import { ExplainCard } from '../ui/ExplainCard';

export const RUIN = { p: 0.486, a: 50, N: 100 };

export function CrowdStats({ s }: { s: CrowdSummary }) {
  return (
    <div className="l3-trio">
      <div>
        <p className="l3-trio__v is-loss">{pct(s.bankrupt / s.players)}</p>
        <p className="l3-trio__k">bangkrut</p>
      </div>
      <div>
        <p className="l3-trio__v">{rpShort(s.median)}</p>
        <p className="l3-trio__k">saldo median</p>
      </div>
      <div>
        <p className="l3-trio__v is-gold">{pct(s.bigWin / s.players)}</p>
        <p className="l3-trio__k">untung besar (≥ 2× modal)</p>
      </div>
    </div>
  );
}

export function RunButton({ crowd, label, onRun }: { crowd: CrowdRunner; label: string; onRun: () => void }) {
  if (crowd.running) {
    return (
      <div className="l3-progress" role="status">
        <p>Menjalankan… {Math.round(crowd.progress * 100)}%</p>
        <div className="l3-bar" aria-hidden="true">
          <div className="l3-bar__fill" style={{ width: `${crowd.progress * 100}%`, background: 'var(--gold)' }} />
        </div>
      </div>
    );
  }
  return (
    <button type="button" className="l3-btn l3-btn--gold" onClick={onRun}>
      {label}
    </button>
  );
}

export function Pemain({ crowd, a, wide }: { crowd: CrowdRunner; a: Analysis; wide: boolean }) {
  const s = crowd.result;
  const run = () => crowd.run(CONFIG_STANDARD);
  const ruin = ruinProbability(RUIN.p, RUIN.a, RUIN.N);
  const edge = 1 - a.rtp;

  const tryPanel = (
    <section className="l3-panel" aria-label="Coba">
      <div className="l3-panel__head">
        <p className="l3-panel__title">Saldo akhir {CROWD_DEFAULT.players.toLocaleString('id-ID')} pemain</p>
        <p className="l3-panel__sub">
          modal {rpShort(CROWD_DEFAULT.capital)}, taruhan {fmtRp(CROWD_DEFAULT.bet)}, maks. {CROWD_DEFAULT.maxRounds.toLocaleString('id-ID')} putaran
        </p>
      </div>
      <Histogram
        s={s}
        capital={CROWD_DEFAULT.capital}
        overlay={
          !s ? (
            <div className="l3-hist__overlay">
              <RunButton crowd={crowd} label="Jalankan 1.000 pemain" onRun={run} />
            </div>
          ) : null
        }
      />
      {s ? (
        <>
          <CrowdStats s={s} />
          <div className="l3-row-between">
            <p className="l3-fine">Seed {s.seed}. Tiap pemain berhenti saat saldo kurang dari taruhan.</p>
            <RunButton crowd={crowd} label="Jalankan lagi" onRun={run} />
          </div>
        </>
      ) : null}
    </section>
  );

  const unlocked = !!s;
  const avgW = s?.avgWagered ?? 0;
  const expLoss = edge * avgW;
  const realLoss = s ? s.houseProfit / s.players : 0;
  const explain = (
    <>
      <ExplainCard
        world="casino"
        unlocked={unlocked}
        lockText="Penjelasannya terbuka setelah simulasi selesai."
        result={s ? `${pct(s.bankrupt / s.players)} bangkrut, padahal mesinnya mengembalikan ${pct(a.rtp)}.` : ''}
        tex={
          s
            ? `\\begin{aligned}E[X] &= (\\text{RTP} - 1) \\times \\text{total taruhan}\\\\ &= ${texNum(a.rtp - 1, 3)} \\times ${texRp(avgW)}\\\\ &= ${texRp(-expLoss)}\\end{aligned}`
            : undefined
        }
        meaning={
          s
            ? `Rata-rata tiap pemain memutar ${fmtRp(avgW)} dalam ${num(s.avgRounds, 0)} putaran, lebih dari modalnya, karena uang menang ikut diputar lagi. ${pct(Math.abs(edge))} darinya hilang: ${fmtRp(expLoss)} menurut rumus, ${fmtRp(realLoss)} di simulasimu. Hasil slot naik-turun tajam, jadi kebanyakan saldo menyentuh nol lebih dulu.`
            : ''
        }
        judol="RTP tinggi terdengar aman. Padahal RTP adalah rata-rata dari semua uang yang diputar, bukan peluang kamu pulang membawa untung."
      />
      <ExplainCard
        world="casino"
        unlocked={unlocked}
        lockText="Penjelasan gambler's ruin ikut terbuka setelah simulasi."
        result={`Dengan peluang menang ${num(RUIN.p, 3)} per ronde, ${pct(ruin)} pemain bangkrut sebelum modalnya jadi dua kali lipat.`}
        tex={`P(\\text{bangkrut}) = 1 - \\frac{1-(q/p)^{a}}{1-(q/p)^{N}} = ${texPct(ruin)}`}
        meaning={
          <>
            Ini rumus <i>gambler's ruin</i> (rantai Markov). Anggap taruhan {fmtRp(CROWD_DEFAULT.bet)} = 1 unit: modal {rpShort(CROWD_DEFAULT.capital)} = <i>a</i> = {RUIN.a} unit, target dua kali lipat <i>N</i> = {RUIN.N} unit. Peluang menang tiap ronde <i>p</i> = {num(RUIN.p, 3)}, cuma sedikit di bawah setengah, tapi selisih kecil itu menumpuk tiap ronde.
          </>
        }
        judol={
          s
            ? `${
                s.bigWin > 0
                  ? `Cuma ${s.bigWin} dari ${s.players.toLocaleString('id-ID')} pemain di simulasimu yang untung besar. Merekalah yang videonya muncul di FYP-mu.`
                  : `Di simulasimu tidak ada satu pun dari ${s.players.toLocaleString('id-ID')} pemain yang untung besar. Yang segelintir di dunia nyata itulah yang videonya muncul di FYP-mu.`
              } ${s.bankrupt.toLocaleString('id-ID')} yang bangkrut tidak bikin video: inilah bias selamat.`
            : ''
        }
      />
      {s ? <p className="l3-fine">Angka di atas dari simulasimu barusan. Aplikasi menghitung ulang tiap kali kamu jalankan.</p> : null}
    </>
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
