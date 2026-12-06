// Panel "Rincian RTP" (Proyektor.dc.html): payline, scatter, free spin, dan bagian bandar,
// semua dari analyze() sehingga ikut berubah kalau isi gulungan berubah.
import type { Analysis } from '../../../lib/slot';
import { pct } from '../lib/format';
import { Formula } from '../ui/Formula';

export const RTP_TEX =
  String.raw`\begin{aligned}\text{RTP} &= \textstyle\sum_{s,k} \text{pay}(s,k)\,q_1(s)\cdots q_k(s)\\ &\qquad\cdot\bigl(1-q_{k+1}(s)\bigr)\\ &\quad+ \text{RTP}_{\text{scatter}} + \text{RTP}_{\text{free spin}}\end{aligned}`;

export function RtpBreakdown({ a, title }: { a: Analysis; title?: string }) {
  const edge = a.houseEdge;
  const scale = Math.max(1, a.rtp);
  const parts = [
    { name: 'Payline', v: a.lineRtp, c: 'var(--l3-payline)' },
    { name: 'Scatter', v: a.scatterRtp, c: 'var(--gold)' },
    { name: 'Free spin', v: a.freeSpinRtp, c: 'var(--chalk-2)' },
    { name: edge >= 0 ? 'Bandar' : 'Bandar rugi', v: Math.abs(edge), c: 'var(--loss)' },
  ];
  return (
    <div className="l3-panel l3-rtp">
      <p className="l3-panel__title">{title ?? `Rincian RTP ${pct(a.rtp)}`}</p>
      <div className="l3-rtp__tex">
        <Formula tex={RTP_TEX} display />
      </div>
      <div className="l3-rtp__rows">
        {parts.map((p) => (
          <div className="l3-rtp__row" key={p.name}>
            <span className="l3-rtp__name">{p.name}</span>
            <div className="l3-bar" aria-hidden="true">
              <div className="l3-bar__fill" style={{ width: `${Math.max(0, Math.min(100, (Math.abs(p.v) / scale) * 100))}%`, background: p.c }} />
            </div>
            <span className="l3-rtp__val">{pct(p.v)}</span>
          </div>
        ))}
      </div>
      {edge < 0 ? <p className="l3-note">Mesin ini membayar lebih dari yang masuk. Bandar rugi {pct(-edge)} dari tiap rupiah taruhan.</p> : null}
    </div>
  );
}
