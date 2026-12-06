// Simbol gulungan sebagai SVG (bentuk dari mockup Level3.dc.html; Lemon dan Ceri ditambahkan).
import type { Sym } from '../../../lib/slot';

interface Glyph {
  d: string;
  fill: string;
  stroke?: string;
  extra?: { d: string; stroke: string };
}

const G: Record<Sym, Glyph> = {
  SEVEN: { d: 'M5 4h14v3.2L11.6 21H7.8l7.1-13.6H5z', fill: '#B3262E' },
  GEM: { d: 'M12 2.5 21.5 12 12 21.5 2.5 12z', fill: '#1C50A7' },
  CROWN: { d: 'M3 7.5l4.6 4.3L12 4.5l4.4 7.3L21 7.5 19.2 19H4.8z', fill: '#8A5A00' },
  BELL: { d: 'M12 2.8c-3.6 0-5.8 2.8-5.8 6.6V14L4 17.4h16L17.8 14V9.4c0-3.8-2.2-6.6-5.8-6.6zM9.6 18.6a2.4 2.4 0 0 0 4.8 0z', fill: '#B04A12' },
  STAR: { d: 'M12 2.5l2.9 6.2 6.6.7-4.9 4.5 1.4 6.6L12 17.2l-6 3.3 1.4-6.6-4.9-4.5 6.6-.7z', fill: '#1D1F24' },
  LEMON: { d: 'M2.6 12c1.2-.4 1.6-1.4 2.6-2.6C7 7.3 9.4 6 12 6s5 1.3 6.8 3.4c1 1.2 1.4 2.2 2.6 2.6-1.2.4-1.6 1.4-2.6 2.6C17 16.7 14.6 18 12 18s-5-1.3-6.8-3.4C4.2 13.4 3.8 12.4 2.6 12z', fill: '#2F6B45' },
  CHERRY: {
    d: 'M7.6 12.4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm8.8-1.4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
    fill: '#8E1F4A',
    extra: { d: 'M7.8 12.6C8.6 8.4 11.6 4.8 17.4 3.2M16.4 11.2c-.6-3 0-5.6 1-8', stroke: '#2F6B45' },
  },
  BOLT: { d: 'M13.5 2 4.5 14h6.6L9.8 22 19.5 9.5h-6.7z', fill: '#E3B341', stroke: '#1A1405' },
};

export function SymbolIcon({ sym, className }: { sym: Sym; className?: string }) {
  const g = G[sym];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {g.extra ? <path d={g.extra.d} fill="none" stroke={g.extra.stroke} strokeWidth="1.8" strokeLinecap="round" /> : null}
      <path d={g.d} fill={g.fill} stroke={g.stroke ?? 'none'} strokeWidth="1.2" strokeLinejoin="round" fillRule="evenodd" />
    </svg>
  );
}
