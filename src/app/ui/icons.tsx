// Ikon SVG inline, stroke 2–2.4, warna currentColor. Tidak ada emoji/glyph sebagai ikon.
import type { SVGProps } from 'react';

type IconProps = { size?: number; label?: string } & Omit<SVGProps<SVGSVGElement>, 'children'>;

function base({ size = 20, label, ...rest }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }),
    ...rest,
  };
}

export function LockIcon(p: IconProps) {
  return (
    <svg {...base({ size: 22, ...p })} strokeWidth={2.2}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function ChevronRight(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p })} strokeWidth={2.4}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function ChevronLeft(p: IconProps) {
  return (
    <svg {...base({ size: 20, ...p })} strokeWidth={2.4}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p })} strokeWidth={2.6}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function CrossIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p })} strokeWidth={2.6}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function PlusIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p })} strokeWidth={2.4}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p })} strokeWidth={2.4}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function ExternalIcon(p: IconProps) {
  return (
    <svg {...base({ size: 14, ...p })} strokeWidth={2.2}>
      <path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" />
    </svg>
  );
}

export function RefreshIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p })} strokeWidth={2.2}>
      <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" />
    </svg>
  );
}

export function PenIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p })} strokeWidth={2.2}>
      <path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z" />
      <path d="M14 7l3 3" />
    </svg>
  );
}
