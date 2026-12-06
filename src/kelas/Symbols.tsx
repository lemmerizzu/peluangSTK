import type { Sym } from '../lib/slot';
import { SYM_NAME } from '../lib/slot';

// Path simbol mengikuti mockup Level3/KelasJoin. Warna dipilih kontras ≥ 3:1 di atas sel #F4F1EA.
const GLYPH: Record<Sym, { d: string; fill: string; stroke?: string }> = {
  SEVEN: { d: 'M5 4h14v3.2L11.6 21H7.8l7.1-13.6H5z', fill: '#B3262E' },
  GEM: { d: 'M12 2.5 21.5 12 12 21.5 2.5 12z', fill: '#1C50A7' },
  CROWN: { d: 'M3 7.5l4.6 4.3L12 4.5l4.4 7.3L21 7.5 19.2 19H4.8z', fill: '#8A5A00' },
  BELL: {
    d: 'M12 2.8c-3.6 0-5.8 2.8-5.8 6.6V14L4 17.4h16L17.8 14V9.4c0-3.8-2.2-6.6-5.8-6.6zM9.6 18.6a2.4 2.4 0 0 0 4.8 0z',
    fill: '#B04A12',
  },
  STAR: { d: 'M12 2.5l2.9 6.2 6.6.7-4.9 4.5 1.4 6.6L12 17.2l-6 3.3 1.4-6.6-4.9-4.5 6.6-.7z', fill: '#1D1F24' },
  LEMON: {
    d: 'M2.6 12.6c1.6-4.6 5.3-7.6 9.6-7.6 3.4 0 6.3 1.9 7.9 4.6l1.5-.2-.6 1.7c.3 1 .3 2 0 3l.6 1.7-1.5-.2c-1.6 2.7-4.5 4.4-7.9 4.4-4.3 0-8-2.9-9.6-7.4z',
    fill: '#5E6B12',
  },
  CHERRY: {
    d: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zm0 4a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z',
    fill: '#2F6B45',
  },
  BOLT: { d: 'M13.5 2 4.5 14h6.6L9.8 22 19.5 9.5h-6.7z', fill: '#E3B341', stroke: '#1A1405' },
};

export function SymIcon({ sym, size = 28, decorative = false }: { sym: Sym; size?: number; decorative?: boolean }) {
  const g = GLYPH[sym];
  const a11y = decorative ? { 'aria-hidden': true as const } : { role: 'img', 'aria-label': SYM_NAME[sym] };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...a11y}>
      <path d={g.d} fill={g.fill} stroke={g.stroke ?? 'none'} strokeWidth={1.2} strokeLinejoin="round" fillRule="evenodd" />
    </svg>
  );
}

// Ikon kontrol (stroke konsisten, currentColor).
type IconName = 'minus' | 'plus' | 'lock' | 'unlock' | 'bolt' | 'repeat' | 'wallet' | 'logout' | 'eye' | 'refresh' | 'userX' | 'close';
const ICON: Record<IconName, string> = {
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z',
  unlock: 'M7 11V8a5 5 0 0 1 9.6-2M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z',
  bolt: 'M13.5 2 4.5 14h6.6L9.8 22 19.5 9.5h-6.7z',
  repeat: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
  wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 13h2',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  eye: 'M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  refresh: 'M20 11a8 8 0 0 0-14.6-4.5L4 8M4 3v5h5M4 13a8 8 0 0 0 14.6 4.5L20 16M20 21v-5h-5',
  userX: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 8l5 5M22 8l-5 5',
  close: 'M6 6l12 12M18 6 6 18',
};

export function Icon({ name, size = 20, strokeWidth = 2.4 }: { name: IconName; size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none' }}
    >
      <path d={ICON[name]} />
    </svg>
  );
}
