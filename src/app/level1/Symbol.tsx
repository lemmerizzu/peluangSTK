// Ikon simbol gulungan (SVG). Warna dari token; hijau kulit semangka tidak ada di token, jadi didefinisikan di sini.
import { SYMBOL_NAMES, type SymbolId } from './logic';

const RIND = '#2F7D4F'; // hijau kulit semangka (tidak ada token hijau di tokens.css)

export function SymbolIcon({ id, size = 28, title = true }: { id: SymbolId; size?: number; title?: boolean }) {
  const a11y = title ? { role: 'img' as const, 'aria-label': SYMBOL_NAMES[id] } : { 'aria-hidden': true as const };
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" {...a11y} style={{ display: 'block', flex: 'none' }}>
      {id === 'lemon' && (
        <>
          <ellipse cx="16" cy="17" rx="11" ry="8.5" fill="var(--pencil)" stroke="var(--ink)" strokeWidth="1.8" transform="rotate(-20 16 17)" />
          <path d="M24 9.5l3-2.5" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {id === 'ceri' && (
        <>
          <path d="M11 20C12 12 16 7 22 5M21 21c0-6-1-11 1-16" fill="none" stroke={RIND} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="10.5" cy="22" r="5.5" fill="var(--red-pen)" stroke="var(--ink)" strokeWidth="1.6" />
          <circle cx="21.5" cy="23" r="5.5" fill="var(--red-pen)" stroke="var(--ink)" strokeWidth="1.6" />
        </>
      )}
      {id === 'semangka' && (
        <>
          <path d="M3.5 11h25a12.5 12.5 0 0 1-25 0z" fill={RIND} stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M6.5 11h19a9.5 9.5 0 0 1-19 0z" fill="var(--red-pen)" />
          <circle cx="12" cy="14.5" r="1.1" fill="var(--ink)" />
          <circle cx="16" cy="17" r="1.1" fill="var(--ink)" />
          <circle cx="20" cy="14.5" r="1.1" fill="var(--ink)" />
        </>
      )}
      {id === 'tujuh' && (
        <path d="M8 6h16v3.2L15 27h-4.6l8.6-17.2H8z" fill="var(--red-pen)" stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round" />
      )}
      {id === 'lonceng' && (
        <>
          <path d="M16 5c-5 0-8 4-8 9v5l-3 4h22l-3-4v-5c0-5-3-9-8-9z" fill="var(--gold)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="16" cy="26" r="2.6" fill="var(--ink)" />
        </>
      )}
      {id === 'bintang' && (
        <path
          d="M16 3.5l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3L16 22.6l-7.4 3.9 1.4-8.3-6-5.9 8.3-1.2z"
          fill="var(--cobalt)"
          stroke="var(--ink)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
