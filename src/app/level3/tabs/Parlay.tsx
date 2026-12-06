// Tab Parlay: pilih 2–8 tim, odds per tim, simulasi 10.000 tiket. RTP = Π (p × odds).
import { useState } from 'react';
import { fmtNum, fmtRp } from '../../../lib/math';
import { mulberry32, randomSeed } from '../../../lib/rng';
import { num, oddsList, pct, rpShort, texNum, texPct } from '../lib/format';
import { parlayHitProb, parlayMultiplier, parlayRtp, simulateParlay, type ParlaySim } from '../lib/parlay';
import { Stepper } from '../parts/Stepper';
import { ExplainCard } from '../ui/ExplainCard';

export const P_MATCH = 0.5;
export const TICKETS = 10_000;
export const STAKE = 10_000;
export const MIN_K = 2;
export const MAX_K = 8;
export const DEFAULT_ODDS = 1.9;

const MATCHES = [
  'Rajawali FC vs Banteng United',
  'Elang Jaya vs Macan Kota',
  'Badak Utara vs Hiu Selatan',
  'Kancil FC vs Komodo Raya',
  'Garuda Muda vs Merpati Biru',
  'Kijang FC vs Cendrawasih',
  'Naga Laut vs Singa Bukit',
  'Pelita FC vs Bintang Timur',
];

export interface ParlayState {
  k: number;
  odds: number[];
}

export const PARLAY_DEFAULT: ParlayState = { k: 5, odds: new Array(MAX_K).fill(DEFAULT_ODDS) };

export function parlayTex(odds: number[]): string {
  const rtp = parlayRtp(odds, P_MATCH);
  const same = odds.every((o) => o === odds[0]);
  const body = same
    ? `(${texNum(P_MATCH, 1)} \\times ${texNum(odds[0], 2)})^{${odds.length}}`
    : `${texNum(P_MATCH, 1)}^{${odds.length}} \\times ${texNum(parlayMultiplier(odds), 2)}`;
  return `\\begin{aligned}\\text{RTP}_{\\text{parlay}} &= \\prod_{i=1}^{${odds.length}} p_i\\,o_i\\\\ &= ${body}\\\\ &= ${texPct(rtp)}\\end{aligned}`;
}

export function Parlay({ state, setState, wide }: { state: ParlayState; setState: (s: ParlayState) => void; wide: boolean }) {
  const [sim, setSim] = useState<(ParlaySim & { seed: number; k: number; odds: number[] }) | null>(null);
  const odds = state.odds.slice(0, state.k);
  const mult = parlayMultiplier(odds);
  const pHit = parlayHitProb(state.k, P_MATCH);
  const stale = !!sim && (sim.k !== state.k || sim.odds.some((o, i) => o !== odds[i]));

  const setOdd = (i: number, v: number) => {
    const next = state.odds.slice();
    next[i] = Math.round(Math.min(5, Math.max(1.05, v)) * 100) / 100;
    setState({ ...state, odds: next });
  };

  const run = () => {
    const seed = randomSeed();
    setSim({ ...simulateParlay(odds, TICKETS, STAKE, mulberry32(seed), P_MATCH), seed, k: state.k, odds });
  };

  const tryPanel = (
    <section className="l3-panel" aria-label="Coba">
      <p className="l3-panel__title">Racik tiket mix parlay</p>
      <Stepper
        label="jumlah tim"
        caption="Jumlah tim"
        value={`${state.k} tim`}
        onDec={() => setState({ ...state, k: state.k - 1 })}
        onInc={() => setState({ ...state, k: state.k + 1 })}
        canDec={state.k > MIN_K}
        canInc={state.k < MAX_K}
      />
      <ul className="l3-matches">
        {odds.map((o, i) => (
          <li key={i} className="l3-match">
            <span className="l3-match__name">{MATCHES[i]}</span>
            <Stepper
              compact
              label={`odds ${MATCHES[i]}`}
              value={fmtNum(o, 2)}
              onDec={() => setOdd(i, o - 0.05)}
              onInc={() => setOdd(i, o + 0.05)}
              canDec={o > 1.05}
              canInc={o < 5}
            />
          </li>
        ))}
      </ul>
      <p className="l3-fine">Pertandingan rekaan. Tiap laga dianggap 50:50.</p>
      <div className="l3-kv">
        <p>
          Kalau semua tembus, {fmtRp(STAKE)} jadi <b className="is-gold">{fmtRp(STAKE * mult)}</b> (×{num(mult, 2)}).
        </p>
        <p>
          Peluang tembus: 1 dari {Math.round(1 / pHit).toLocaleString('id-ID')}.
        </p>
      </div>
      <button type="button" className="l3-btn l3-btn--gold" onClick={run}>
        Pasang {TICKETS.toLocaleString('id-ID')} tiket
      </button>
      {sim ? (
        <div className="l3-parlay-res" aria-live="polite">
          <div className="l3-trio">
            <div>
              <p className="l3-trio__v">{sim.hits.toLocaleString('id-ID')}</p>
              <p className="l3-trio__k">tiket tembus</p>
            </div>
            <div>
              <p className="l3-trio__v is-gold">{pct(sim.rtp)}</p>
              <p className="l3-trio__k">uang yang balik</p>
            </div>
            <div>
              {/* Odds di atas harga adil bisa membuat bandar rugi: label ikut tanda, angkanya selalu positif. */}
              <p className="l3-trio__v is-loss">{rpShort(Math.abs(sim.paidIn - sim.paidOut))}</p>
              <p className="l3-trio__k">{sim.paidIn - sim.paidOut >= 0 ? 'disimpan bandar' : 'bandar rugi'}</p>
            </div>
          </div>
          <div className="l3-paybars">
            <div className="l3-paybar">
              <span>Bayar</span>
              <div className="l3-bar" aria-hidden="true">
                <div className="l3-bar__fill" style={{ width: '100%', background: 'var(--chalk-2)' }} />
              </div>
              <span>{fmtRp(sim.paidIn)}</span>
            </div>
            <div className="l3-paybar">
              <span>Balik</span>
              <div className="l3-bar" aria-hidden="true">
                <div className="l3-bar__fill" style={{ width: `${Math.min(100, sim.rtp * 100)}%`, background: 'var(--gold)' }} />
              </div>
              <span>{fmtRp(sim.paidOut)}</span>
            </div>
          </div>
          <p className="l3-fine" title={`seed ${sim.seed}`} data-seed={sim.seed}>
            {stale ? 'Tiketmu sudah berubah. Pasang lagi untuk hasil terbaru.' : 'Hasil berbeda tiap kali dipasang.'}
          </p>
        </div>
      ) : null}
    </section>
  );

  const sk = sim?.k ?? state.k;
  const so = sim?.odds ?? odds;
  const srtp = parlayRtp(so, P_MATCH);
  const sameOdds = so.every((o) => o === so[0]);
  const fair = Math.round(1 / parlayHitProb(sk, P_MATCH)).toLocaleString('id-ID');
  // Rata-rata geometris odds: satu odds yang memberi RTP sama kalau dipakai di semua tim.
  const gOdds = Math.pow(parlayMultiplier(so), 1 / so.length);
  const tableOdds = sameOdds ? so[0] : gOdds;
  const allBelow = so.every((o) => o < 2);
  const allAtLeast = so.every((o) => o >= 2);
  const explain = (
    <>
      <ExplainCard
        world="casino"
        unlocked={!!sim}
        lockText={`Penjelasannya terbuka setelah kamu memasang ${TICKETS.toLocaleString('id-ID')} tiket.`}
        result={sim ? `Dari ${TICKETS.toLocaleString('id-ID')} tiket ${sk} tim, cuma ${sim.hits.toLocaleString('id-ID')} yang tembus. Teorinya, pemain dapat balik ${pct(srtp)}.` : ''}
        tex={sim ? parlayTex(so) : undefined}
        meaning={
          <>
            Tiap laga kejadian bebas, jadi peluang semua tembus dikalikan: (1/2)<sup>{sk}</sup> = 1 dari {fair}. Odds adil untuk laga 50:50 adalah 2,00.{' '}
            {allBelow
              ? `Odds-mu (${oddsList(so)}) di bawah itu, jadi tiap tim sudah dipotong sebagian, dan potongan itu ikut dikalikan di tiap tim yang kamu tambah.`
              : allAtLeast
                ? `Odds-mu (${oddsList(so)}) ${srtp > 1 ? 'di atas' : 'pas di'} harga adil, jadi tidak ada potongan: di tiket seperti ini ${srtp > 1 ? 'bandar yang rugi' : 'bandar tidak untung'}. Bandar yang ingin untung tidak akan menawarkan odds begini.`
                : `Odds-mu campur (${oddsList(so)}). Tiap odds di bawah 2,00 memotong sebagian, tiap odds di atas 2,00 memberi lebih, dan semuanya dikalikan: hasil akhirnya RTP ${pct(srtp)}.`}
          </>
        }
        judol={
          srtp >= 1
            ? `Parlay diiklankan "modal kecil, hadiah besar". Di tiketmu hadiahnya ×${num(parlayMultiplier(so), 1)}, ${srtp > 1 ? 'di atas' : 'sama dengan'} harga adil ×${fair}: odds di atas harga adil, ${srtp > 1 ? 'bandar yang rugi' : 'bandar tidak dapat apa-apa'}. Bandar yang ingin untung tidak akan menawarkan odds seperti ini.`
            : `Parlay diiklankan "modal kecil, hadiah besar". Hadiah ×${num(parlayMultiplier(so), 1)} memang besar, tapi harga adilnya ×${fair}. Selisihnya masuk ke bandar.`
        }
      />
      {sim ? (
        <section className="l3-panel" aria-label="RTP per jumlah tim">
          <p className="l3-panel__title">
            {sameOdds ? `RTP per jumlah tim (odds ${fmtNum(so[0], 2)} semua)` : `RTP per jumlah tim, kalau semua odds ${fmtNum(gOdds, 2)} (rata-rata geometris odds-mu)`}
          </p>
          <div className="l3-ktable">
            {Array.from({ length: MAX_K - MIN_K + 1 }, (_, i) => MIN_K + i).map((k) => {
              const r = parlayRtp(new Array(k).fill(tableOdds), P_MATCH);
              return (
                <div key={k} className={k === sk ? 'is-on' : ''}>
                  <span>{k} tim</span>
                  <b>{pct(r)}</b>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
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

export function parlaySummary(state: ParlayState) {
  const odds = state.odds.slice(0, state.k);
  return { rtp: parlayRtp(odds, P_MATCH), odds, k: state.k };
}
