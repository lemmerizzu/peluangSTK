// Histogram saldo akhir pemain (bin dari crowd.ts) di atas kertas milimeter X-ray.
import type { ReactNode } from 'react';
import { BIN_COUNT, type CrowdSummary } from '../lib/crowd';
import { rpShort } from '../lib/format';

export function Histogram({ s, overlay, capital }: { s: CrowdSummary | null; overlay?: ReactNode; capital: number }) {
  const bins = s?.bins ?? new Array(BIN_COUNT).fill(0);
  const max = Math.max(1, ...bins);
  const label = s
    ? `Histogram saldo akhir ${s.players} pemain: ${s.bins[0]} bangkrut (batang paling kiri), ${s.bigWin} untung besar (batang paling kanan).`
    : 'Grafik kosong. Jalankan simulasi untuk mengisinya.';
  return (
    <div className="l3-hist">
      <div className="mm-dark l3-hist__plot" role="img" aria-label={label}>
        {bins.map((v, i) => {
          const c = i === 0 ? 'var(--loss)' : i === BIN_COUNT - 1 ? 'var(--gold)' : i >= 6 ? 'var(--chalk-2)' : 'var(--muted-bar)';
          const h = s ? Math.max(v > 0 ? 3 : 0, (v / max) * 100) : 0;
          return (
            <div className="l3-hist__col" key={i}>
              <div className="l3-hist__bar" style={{ height: `${h}%`, background: c }}>
                {s && v > 0 ? <span className="l3-hist__count">{v}</span> : null}
              </div>
            </div>
          );
        })}
        {overlay}
      </div>
      <div className="l3-hist__axis" aria-hidden="true">
        <span>bangkrut</span>
        <span className="l3-hist__mid">modal {rpShort(capital)}</span>
        <span>≥ {rpShort(2 * capital)}</span>
      </div>
    </div>
  );
}
