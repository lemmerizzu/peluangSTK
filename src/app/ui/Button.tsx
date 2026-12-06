import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { MinusIcon, PlusIcon } from './icons';
import './ui.css';

/**
 * Button: tombol dengan tinggi ≥44px.
 *
 * Props: semua atribut <button> plus
 *   variant?: 'primary' | 'secondary' | 'ghost' | 'gold'   default 'primary' (pulpen biru); gold = dunia kasino
 *   size?: 'normal' | 'small'                              small = 44px
 *   block?: boolean                                        lebar penuh
 *   ref?: Ref<HTMLButtonElement>                           (React 19: ref sebagai prop) untuk memindahkan fokus
 */
export function Button({
  variant = 'primary',
  size = 'normal',
  block = false,
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>;
  variant?: 'primary' | 'secondary' | 'ghost' | 'gold';
  size?: 'normal' | 'small';
  block?: boolean;
}) {
  const cls = ['ui-btn', `ui-btn--${variant}`];
  if (size === 'small') cls.push('ui-btn--small');
  if (block) cls.push('ui-btn--block');
  if (className) cls.push(className);
  return <button type={type} className={cls.join(' ')} {...rest} />;
}

/**
 * Stepper: angka dengan tombol − dan + (44px).
 * Props: value, min, max, onChange(next), label (nama nilai untuk pembaca layar), format?(v) -> ReactNode
 * Di batas min/max tombolnya aria-disabled (tetap bisa difokus) dan klik diabaikan.
 */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  format,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
  format?: (v: number) => ReactNode;
}) {
  // aria-disabled (bukan disabled) supaya fokus tidak jatuh ke <body> saat nilai mencapai batas.
  const atMin = value <= min;
  const atMax = value >= max;
  return (
    <span className="ui-stepper" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={`Kurangi ${label}`}
        aria-disabled={atMin || undefined}
        onClick={() => {
          if (!atMin) onChange(Math.max(min, value - 1));
        }}
      >
        <MinusIcon />
      </button>
      <output aria-live="polite">{format ? format(value) : value}</output>
      <button
        type="button"
        aria-label={`Tambah ${label}`}
        aria-disabled={atMax || undefined}
        onClick={() => {
          if (!atMax) onChange(Math.min(max, value + 1));
        }}
      >
        <PlusIcon />
      </button>
    </span>
  );
}
