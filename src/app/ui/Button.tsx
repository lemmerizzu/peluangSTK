import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { MinusIcon, PlusIcon } from './icons';
import './ui.css';

/**
 * Button: tombol dengan tinggi ≥44px.
 *
 * Props: semua atribut <button> plus
 *   variant?: 'primary' | 'secondary' | 'ghost' | 'gold'   default 'primary' (pulpen biru); gold = dunia kasino
 *   size?: 'normal' | 'small'                              small = 44px
 *   block?: boolean                                        lebar penuh
 */
export function Button({
  variant = 'primary',
  size = 'normal',
  block = false,
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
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
  return (
    <span className="ui-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Kurangi ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <MinusIcon />
      </button>
      <output aria-live="polite">{format ? format(value) : value}</output>
      <button type="button" aria-label={`Tambah ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <PlusIcon />
      </button>
    </span>
  );
}
