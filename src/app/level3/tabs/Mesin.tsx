// Tab Mesin: slot 5×3 "Mesin Petir Emas" + X-ray yang membongkar sesi sungguhan.
import type { ReactNode } from 'react';
import { fmtRp } from '../../../lib/math';
import { CONFIG_STANDARD, stripLength, type Analysis } from '../../../lib/slot';
import { pct, rpShort, texPct, texRp } from '../lib/format';
import { sessionNet, sessionRtp, winningCells } from '../lib/session';
import { LlnChart } from '../parts/LlnChart';
import { RtpBreakdown } from '../parts/RtpBreakdown';
import { SlotGrid } from '../parts/SlotGrid';
import { Stepper } from '../parts/Stepper';
import { XrayCard } from '../parts/XrayCard';
import { ExplainCard } from '../../ui';
import { AUTO_COUNT, BETS, XRAY_AFTER, type SlotMachine } from './useSlotMachine';

const DIXON = 'https://uwaterloo.ca/reasoning-decision-making-lab/sites/default/files/uploads/files/DixFugetal_10c.pdf';
const BARTON = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5663799/';

export function rtpHeadline(a: Analysis): string {
  const rtp = Math.round(a.rtp * 1000) / 10;
  const house = Math.round((100 - rtp) * 10) / 10;
  const f = (x: number) => x.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  if (house <= 0) return `RTP ${f(rtp)}% artinya tiap Rp100 yang kamu putar, Rp${f(-house)} keluar dari kantong bandar.`;
  return `RTP ${f(rtp)}% artinya tiap Rp100 yang kamu putar, Rp${f(house)} masuk ke bandar.`;
}

function WinOverlay({ m }: { m: SlotMachine }) {
  const r = m.last;
  if (!r || r.total <= 0 || m.busy) return null;
  const net = r.total - m.bet;
  // Saat Auto berjalan, overlay tidak diumumkan tiap kemenangan (pembaca layar bisa kebanjiran).
  const role = m.auto > 0 ? undefined : 'status';
  if (m.xray) {
    return (
      <div className="l3-win l3-win--xray" role={role}>
        <p className="l3-win__big">
          <s>MENANG {fmtRp(r.total)}</s>
        </p>
        <p className="l3-win__small">bersih {net >= 0 ? '+' : ''}{fmtRp(net)}</p>
      </div>
    );
  }
  return (
    <div className="l3-win" role={role}>
      <p className="l3-win__big">{r.base.triggered ? 'BONUS!' : 'MENANG!'}</p>
      <p className="l3-win__small">{fmtRp(r.total)}</p>
      {r.base.triggered ? <p className="l3-win__tiny">{CONFIG_STANDARD.freeSpins} free spin ×{CONFIG_STANDARD.freeSpinMult}</p> : null}
    </div>
  );
}

function Ticker({ m }: { m: SlotMachine }) {
  return (
    <div className={`l3-ticker${m.xray ? ' l3-ticker--fake' : ''}`}>
      <div className="l3-ticker__win" aria-live="off">
        {m.ticker.user} menang <b>{rpShort(m.ticker.amount)}</b>
      </div>
      <div className="l3-ticker__rtp">RTP LIVE {pct(m.ticker.rtp)}</div>
    </div>
  );
}

// Baris kendali: taruhan, Auto, X-ray, PUTAR. Di HP hanya baris ini yang menempel di bawah layar.
function Controls({ m, wide }: { m: SlotMachine; wide: boolean }) {
  const broke = m.balance < m.bet && !m.busy;
  return (
    <div className={wide ? 'l3-controls l3-controls--wide' : 'l3-controls'}>
      <div className="l3-controls__main">
        {wide ? (
          <div className="l3-chip">
            <p className="l3-chip__k">Saldo</p>
            <p className="l3-chip__v is-gold">{fmtRp(m.balance)}</p>
          </div>
        ) : null}
        <div className="l3-controls__left">
          <Stepper
            label="taruhan"
            caption="Taruhan per putaran"
            value={fmtRp(m.bet)}
            onDec={() => m.setBetIndex(m.betIndex - 1)}
            onInc={() => m.setBetIndex(m.betIndex + 1)}
            canDec={m.betIndex > 0}
            canInc={m.betIndex < BETS.length - 1}
            disabled={m.auto > 0}
          />
          <div className="l3-controls__row">
            <button type="button" className="l3-btn l3-btn--ghost" onClick={m.toggleAuto} aria-pressed={m.auto > 0} disabled={broke && m.auto === 0}>
              {m.auto > 0 ? `Stop (${m.auto})` : `Auto ${AUTO_COUNT}×`}
            </button>
            <button
              type="button"
              className="l3-btn l3-btn--xray"
              onClick={m.toggleXray}
              aria-pressed={m.xray}
              aria-disabled={!m.xrayReady}
              aria-describedby={m.xrayReady ? undefined : 'l3-xray-hint'}
            >
              {m.xray && wide ? 'X-ray: nyala' : 'X-ray'}
            </button>
          </div>
        </div>
        {broke ? (
          <button type="button" className="l3-spin l3-spin--refill" onClick={m.refill}>
            Isi saldo
          </button>
        ) : (
          <button type="button" className="l3-spin" onClick={m.spin} disabled={m.busy || m.auto > 0}>
            PUTAR
          </button>
        )}
      </div>
    </div>
  );
}

// Statistik sesi + petunjuk. Tidak ikut menempel, supaya bar kendali di HP tetap pendek.
function SessionInfo({ m }: { m: SlotMachine }) {
  const broke = m.balance < m.bet && !m.busy;
  const left = XRAY_AFTER - m.stats.rounds;
  const net = sessionNet(m.stats);
  return (
    <div className="l3-session">
      <div className="l3-stats">
        <div>
          <p className="l3-stats__k">{m.stats.rounds} putaran</p>
          <p className={`l3-stats__v ${net < 0 ? 'is-loss' : net > 0 ? 'is-gold' : ''}`}>{net > 0 ? '+' : ''}{fmtRp(net)}</p>
        </div>
        <div>
          <p className="l3-stats__k">Lampu menang</p>
          <p className="l3-stats__v">{m.stats.lights} kali</p>
        </div>
        <div>
          <p className="l3-stats__k">Untung beneran</p>
          <p className="l3-stats__v is-gold">{m.xray ? `${m.stats.profits} kali` : '?'}</p>
        </div>
      </div>
      {!m.xrayReady ? (
        <p className="l3-hint" id="l3-xray-hint">
          X-ray terbuka setelah {XRAY_AFTER} putaran. Tinggal {left} lagi.
        </p>
      ) : null}
      {broke ? <p className="l3-hint l3-hint--loss">Saldo habis. Isi saldo menambah Rp200.000 virtual, persis seperti tombol deposit di situs judol.</p> : null}
    </div>
  );
}

const FINE = 'Tanpa uang asli. Nama mesin dan semua angkanya rekaan.';

function XrayExplain({ m, a, wide }: { m: SlotMachine; a: Analysis; wide: boolean }) {
  const s = m.stats;
  if (!m.xray) {
    return (
      <ExplainCard
        world="casino"
        unlocked={false}
        lockText={
          <>
            Putar beberapa kali, lalu nyalakan <b className="l3-xray-word">X-ray</b> untuk melihat isi mesin. Penjelasannya terbuka setelah itu.
          </>
        }
        result=""
        meaning=""
        judol=""
      />
    );
  }
  const pTwo = a.scatterDist[2];
  const pBonus = a.pFreeSpins;
  const ratio = pBonus > 0 ? pTwo / pBonus : 0;
  const bolts = CONFIG_STANDARD.counts.map((c) => c.BOLT);
  const lens = CONFIG_STANDARD.counts.map((c) => stripLength(c));
  const frontHeavy = bolts.slice(0, 3).reduce((x, y) => x + y, 0) / 3 > bolts.slice(3).reduce((x, y) => x + y, 0) / 2;
  const ldwTex = s.lastLdw
    ? `\\underbrace{${texRp(s.lastLdw.win)}}_{\\text{lampu MENANG}} - \\underbrace{${texRp(s.lastLdw.bet)}}_{\\text{taruhan}} = ${texRp(s.lastLdw.win - s.lastLdw.bet)}`
    : `\\text{hadiah} - \\text{taruhan} < 0`;
  const sRtp = sessionRtp(s);
  const edge = a.houseEdge;
  const cards = (
    <>
      <XrayCard
        label="Pahami: kalah yang menyamar"
        result={`${s.ldw} dari ${s.lights} lampu MENANG sebenarnya rugi${s.even > 0 ? `, ${s.even} cuma balik modal` : ''}.`}
        tex={ldwTex}
        meaning="Mesin memutar lampu dan musik yang sama untuk hadiah di bawah taruhan. Otakmu mencatatnya sebagai menang, padahal saldomu turun."
        judol={
          <>
            Peneliti menyebutnya <i>losses disguised as wins</i>: pemain mengingat lebih banyak menang daripada yang sebenarnya terjadi (
            <a href={DIXON} target="_blank" rel="noreferrer">
              Dixon dkk., 2010
            </a>
            ).
          </>
        }
      />
      <XrayCard
        label="Pahami: nyaris dapat bonus"
        result={
          ratio >= 1.5
            ? `Dua petir muncul ${ratio.toLocaleString('id-ID', { maximumFractionDigits: 0 })}× lebih sering dari tiga petir atau lebih.`
            : `Dua petir lawan tiga petir atau lebih: ${pct(pTwo)} lawan ${pct(pBonus)}.`
        }
        tex={`\\begin{aligned}P(\\text{tepat 2 petir}) &= ${texPct(pTwo)}\\\\ P(\\ge 3\\text{ petir}) &= ${texPct(pBonus)}\\end{aligned}`}
        meaning={
          <>
            Petir per gulungan: {bolts.map((b, i) => `${b} dari ${lens[i]}`).join(', ')}.{' '}
            {frontHeavy ? 'Petir sengaja lebih banyak di gulungan 1–3 (kotak oranye), jadi kamu sering melihat dua petir dan merasa tinggal selangkah lagi.' : 'Dua petir terlihat jauh lebih sering daripada tiga, jadi kamu sering merasa tinggal selangkah lagi.'}{' '}
            Di sesimu: {s.nearMiss} kali dua petir, {s.bonus} kali bonus.
          </>
        }
        judol={
          <>
            Nyaris menang membuat orang terus memutar, walau hasilnya tetap kalah (
            <a href={BARTON} target="_blank" rel="noreferrer">
              Barton dkk., 2017
            </a>
            ).
          </>
        }
      />
      <XrayCard
        label="Pahami: RTP teori dan RTP sesimu"
        result={`RTP sesimu ${pct(sRtp)}, RTP teori mesin ini ${pct(a.rtp)}`}
        tex={`\\begin{aligned}\\text{RTP}_{\\text{sesi}} &= \\frac{\\sum \\text{hadiah}}{\\sum \\text{taruhan}}\\\\ &= \\frac{${texRp(s.won)}}{${texRp(s.wagered)}} = ${texPct(sRtp)}\\end{aligned}`}
        meaning={`Sesi pendek naik turun liar. Makin banyak putaran, RTP sesi makin rapat ke ${pct(a.rtp)} (hukum bilangan besar). ${
          edge >= 0 ? `Rata-rata ${pct(edge)} dari tiap rupiah taruhan masuk ke bandar.` : `Mesin ini membayar lebih dari yang masuk: bandar rugi ${pct(-edge)} dari tiap rupiah taruhan.`
        }`}
        judol="Tangkapan layar maxwin dan RTP live diambil dari sesi pendek yang kebetulan di atas garis. Isi gulungan mesinnya tidak berubah."
      >
        {!wide ? <LlnChart path={s.rtpPath} theory={a.rtp} height={130} /> : null}
      </XrayCard>
    </>
  );
  const verdict =
    s.lights === 0
      ? `${s.rounds} putaran tanpa satu pun lampu MENANG. Mesinnya tetap sama.`
      : s.profits === 0
        ? `Dari ${s.lights} lampu MENANG, tidak satu pun yang bikin kamu untung.`
        : `Dari ${s.lights} lampu MENANG, cuma ${s.profits} yang bikin kamu untung.`;
  const note = <p className="l3-xnote">Ticker pemenang dan RTP live diisi angka acak. Keduanya tidak tersambung ke mesin.</p>;
  if (wide) {
    // Layar lebar: baris penuh di bawah kartu ringkasan, tiga kartu berdampingan.
    return (
      <section className="l3-xrow" id="l3-xray-explain" aria-label="Penjelasan X-ray">
        <p className="l3-verdict">{verdict}</p>
        <div className="l3-xgrid">{cards}</div>
        {note}
      </section>
    );
  }
  return (
    <>
      <p className="l3-verdict">{verdict}</p>
      {cards}
      {note}
    </>
  );
}

export function Mesin({ m, a, wide, summary }: { m: SlotMachine; a: Analysis; wide: boolean; summary?: ReactNode }) {
  const wins = winningCells(m.last?.base ?? null);
  const machine = (
    <SlotGrid grid={m.grid} wins={wins} xray={m.xray} spinningReels={m.spinningReels} big={wide}>
      <WinOverlay m={m} />
    </SlotGrid>
  );
  const reelInfo = m.xray ? (
    <p className="l3-reelinfo">
      Isi gulungan (petir/total): {CONFIG_STANDARD.counts.map((c) => `${c.BOLT}/${stripLength(c)}`).join(' · ')}
    </p>
  ) : null;

  if (wide) {
    return (
      <>
        <div className="l3-wide-mesin">
          <div className="l3-wide-mesin__left">
            <h1 className="l3-h1-wide">{rtpHeadline(a)}</h1>
            <Ticker m={m} />
            {machine}
            {reelInfo}
            <Controls m={m} wide />
            <SessionInfo m={m} />
            {m.xray ? (
              <button type="button" className="l3-link" onClick={() => document.getElementById('l3-xray-explain')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                Lihat penjelasan X-ray di bawah ringkasan
              </button>
            ) : (
              <XrayExplain m={m} a={a} wide />
            )}
            <p className="l3-fine">{FINE}</p>
          </div>
          <div className="l3-wide-mesin__right">
            <RtpBreakdown a={a} />
            <div className="l3-panel">
              <div className="l3-panel__head">
                <p className="l3-panel__title">Hukum bilangan besar</p>
                <p className="l3-panel__sub">RTP sesimu dan RTP teori, {m.stats.rounds} putaran</p>
              </div>
              <LlnChart path={m.stats.rtpPath} theory={a.rtp} />
              <p className="l3-panel__text">{llnText(m, a)}</p>
            </div>
          </div>
        </div>
        {summary}
        {m.xray ? <XrayExplain m={m} a={a} wide /> : null}
      </>
    );
  }
  return (
    <div className="l3-mesin">
      <Ticker m={m} />
      {machine}
      {reelInfo}
      <SessionInfo m={m} />
      <div className="l3-stack l3-mesin__explain">
        <XrayExplain m={m} a={a} wide={false} />
      </div>
      <Controls m={m} wide={false} />
      <p className="l3-fine">{FINE}</p>
    </div>
  );
}

function llnText(m: SlotMachine, a: Analysis): string {
  const p = m.stats.rtpPath;
  if (p.length < 10) return `Putar mesinnya. Di awal, RTP sesimu bisa jauh di atas atau di bawah ${pct(a.rtp)}. Angka awal itu yang orang pamerkan sebagai gacor.`;
  const head = p.slice(0, Math.min(50, p.length));
  const lo = Math.min(...head);
  const hi = Math.max(...head);
  return `Di ${head.length} putaran pertamamu, RTP sesi bergerak antara ${pct(lo, 0)} dan ${pct(hi, 0)}. Angka awal itu yang orang pamerkan sebagai gacor. Makin lama kamu main, RTP sesi makin rapat ke garis ${pct(a.rtp)}.`;
}
