import { useState } from 'react';
import { ExplainCard } from '../ui/ExplainCard';
import { Button } from '../ui/Button';
import { ChevronRight } from '../ui/icons';
import { fmtNum, fmtPct, fmtRp } from '../../lib/math';
import { randomSeed } from '../../lib/rng';
import { TICKETS_PER_RUN, TICKET_PRICE, TOGEL, expectedBack, simulateTogel, type TogelRun, type TogelType } from './logic';

const TYPES: TogelType[] = ['2D', '3D', '4D'];

/** Rupiah dalam juta, mis. 72.100.000 -> "Rp72,1 jt". */
function fmtJt(v: number): string {
  if (v === 0) return 'Rp0';
  const jt = v / 1_000_000;
  // Spasi tak-putus supaya "Rp30" dan "jt" tidak terpisah baris.
  return `Rp${fmtNum(jt, Number.isInteger(jt) ? 0 : 1)} jt`;
}

interface Totals {
  tickets: number;
  hits: number;
  runs: number;
}

export function Togel({ onNext }: { onNext: () => void }) {
  const [type, setType] = useState<TogelType>('4D');
  const [last, setLast] = useState<Partial<Record<TogelType, TogelRun>>>({});
  const [totals, setTotals] = useState<Partial<Record<TogelType, Totals>>>({});
  const spec = TOGEL[type];
  const run = last[type];
  const tot = totals[type];
  const anyRun = Object.keys(last).length > 0;
  const ev = expectedBack(type);
  const nText = fmtNum(spec.n);
  const payText = fmtNum(spec.pay);
  const prize = spec.pay * TICKET_PRICE;
  const fairPct = spec.pay / spec.n;

  function play() {
    const seed = randomSeed();
    const r = simulateTogel(type, TICKETS_PER_RUN, seed);
    setLast((all) => ({ ...all, [type]: r }));
    setTotals((all) => {
      const prev = all[type] ?? { tickets: 0, hits: 0, runs: 0 };
      return { ...all, [type]: { tickets: prev.tickets + r.tickets, hits: prev.hits + r.hits, runs: prev.runs + 1 } };
    });
  }

  const scale = run ? Math.max(run.paid, run.back) : 1;
  const totBackRatio = tot ? (tot.hits * spec.pay) / tot.tickets : 0;

  let judol = `Pasang 10.000 tiket ${type} untuk melihat berapa juta yang masuk ke bandar.`;
  if (run) {
    const kept = run.paid - run.back;
    judol =
      kept >= 0
        ? `Di simulasimu, 10.000 tiket ${type} membayar ${fmtJt(run.paid)} dan menerima ${fmtJt(run.back)}. Sisanya, ${fmtJt(kept)}, masuk ke bandar.`
        : `Di simulasimu kali ini, 10.000 tiket ${type} membayar ${fmtJt(run.paid)} dan menerima ${fmtJt(run.back)}: untung ${fmtJt(-kept)}. Itu keberuntungan satu kali jalan. Pasang lagi beberapa kali dan lihat totalnya turun ke ${fmtPct(fairPct, 0)}.`;
  }

  return (
    <div className="sh-split">
      <section className="sh-card" aria-label="Coba">
        <p className="sh-hint">Pilih jenis togel, lalu pasang 10.000 tiket sekaligus. Lihat berapa uang yang balik.</p>
        <div className="l2-types" role="group" aria-label="Jenis togel">
          {TYPES.map((t) => (
            <button key={t} type="button" className="ui-choice ui-choice--cobalt" aria-pressed={type === t} onClick={() => setType(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="l2-ticketrow">
          <div className="l2-ticket">
            <span className="l2-ticket__label">Contoh tiket</span>
            <span className="l2-ticket__num">{spec.ticket}</span>
          </div>
          <p className="l2-ticketrow__text">
            Ada <b>{nText}</b> nomor yang mungkin keluar. Hadiah kalau tembus: <b>×{payText}</b>.
          </p>
        </div>
        <Button block onClick={play}>
          Pasang 10.000 tiket {type}
        </Button>
        {run ? (
          <div className="l2-result" aria-live="polite">
            <p className="l2-result__head">
              Tembus {fmtNum(run.hits)} kali dari 10.000 tiket.
            </p>
            <div className="l2-bar">
              <span className="l2-bar__label">Kamu bayar</span>
              <div className="l2-bar__track">
                <div className="l2-bar__fill l2-bar__fill--paid" style={{ width: `${(run.paid / scale) * 100}%` }} />
              </div>
              <span className="l2-bar__val">{fmtJt(run.paid)}</span>
            </div>
            <div className="l2-bar">
              <span className="l2-bar__label">Uang balik</span>
              <div className="l2-bar__track l2-bar__track--tint">
                <div className="l2-bar__fill l2-bar__fill--back" style={{ width: `${(run.back / scale) * 100}%` }} />
              </div>
              <span className="l2-bar__val l2-bar__val--back">{fmtJt(run.back)}</span>
            </div>
            <p className="sh-muted">
              Seed RNG: {run.seed}. Tiap klik memakai seed baru, jadi hasilnya berbeda.
              {tot && tot.runs > 1
                ? ` Total ${fmtNum(tot.runs)} klik ${type}: ${fmtNum(tot.tickets)} tiket, uang balik ${fmtPct(totBackRatio, 1)}.`
                : ''}
            </p>
          </div>
        ) : null}
      </section>

      <div className="sh-stack sh-aside">
        <ExplainCard
          unlocked={anyRun}
          lockText="Penjelasannya terbuka setelah kamu memasang tiket."
          result={`Rata-rata uang balik per tiket ${type}: ${fmtRp(ev)}`}
          tex={`\\begin{aligned} E[\\text{balik}] &= P(\\text{tembus}) \\times \\text{hadiah} \\\\ &= \\frac{1}{${nText}} \\times \\text{Rp}${fmtNum(prize)} \\\\ &= \\text{Rp}${fmtNum(ev)} \\end{aligned}`}
          meaning={`Kaidah penggandaan memberi ${nText} nomor ${type}, dan cuma satu yang tembus. Supaya adil, hadiahnya harus ×${nText}. Bandar cuma membayar ×${payText}, jadi rata-rata ${fmtPct(fairPct, 0)} uangmu yang balik dari tiap tiket ${fmtRp(TICKET_PRICE)}.`}
          judol={judol}
          note="Hadiah ×70, ×400, dan ×3.000 diambil dari angka pasaran yang umum beredar. Harga tiket Rp10.000 rekaan. Hasil 10.000 tiket di atas contoh satu kali jalan."
        />
        {anyRun ? (
          <Button block className="sh-next" onClick={onNext}>
            Lanjut: kerjakan kuis
            <ChevronRight />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
