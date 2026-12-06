// Grafik hukum bilangan besar: RTP sesi kumulatif vs garis RTP teori, di kertas milimeter X-ray.
import { pct } from '../lib/format';

const W = 400;
const H = 160;
const YMAX = 2.5; // 250%

export function LlnChart({ path, theory, height = 160 }: { path: number[]; theory: number; height?: number }) {
  const n = path.length;
  const y = (v: number) => H - (Math.min(YMAX, Math.max(0, v)) / YMAX) * H;
  let d = '';
  if (n >= 2) {
    const step = Math.max(1, Math.floor(n / 400));
    const pts: string[] = [];
    for (let i = 0; i < n; i += step) pts.push(`${((i / (n - 1)) * W).toFixed(1)} ${y(path[i]).toFixed(1)}`);
    pts.push(`${W} ${y(path[n - 1]).toFixed(1)}`);
    d = `M${pts.join(' L')}`;
  }
  const ty = y(theory);
  const label =
    n >= 2
      ? `RTP sesimu setelah ${n} putaran ${pct(path[n - 1])}, garis teori ${pct(theory)}.`
      : 'Grafik kosong. Putar mesin untuk menggambarnya.';
  return (
    <div className="l3-lln">
      <div className="mm-dark l3-lln__plot" style={{ height }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={height} preserveAspectRatio="none" role="img" aria-label={label}>
          <line x1="0" y1={y(1)} x2={W} y2={y(1)} stroke="var(--chalk-2)" strokeWidth="1" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1={ty} x2={W} y2={ty} stroke="var(--gold)" strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
          {d ? <path d={d} fill="none" stroke="var(--xray)" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /> : null}
        </svg>
        {n < 2 ? <p className="l3-lln__empty">Putar mesin untuk menggambar grafiknya.</p> : null}
      </div>
      <div className="l3-lln__legend">
        <span>
          <i className="l3-swatch" style={{ background: 'var(--xray)' }} /> RTP sesimu{n >= 1 ? `: ${pct(path[n - 1])}` : ''}
        </span>
        <span>
          <i className="l3-swatch l3-swatch--dash" /> teori {pct(theory)}
        </span>
        <span>skala 0–250%</span>
      </div>
    </div>
  );
}
