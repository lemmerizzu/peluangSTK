// Kontrol − nilai + (tombol bulat 44px).
import type { ReactNode } from 'react';
import { MinusIcon, PlusIcon } from '../ui/icons';

interface Props {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  onDec: () => void;
  onInc: () => void;
  canDec: boolean;
  canInc: boolean;
  disabled?: boolean;
  compact?: boolean;
}

export function Stepper({ label, value, caption, onDec, onInc, canDec, canInc, disabled, compact }: Props) {
  return (
    <div className={`l3-stepper${compact ? ' l3-stepper--compact' : ''}`}>
      <button type="button" className="l3-round" aria-label={`Kurangi ${label}`} onClick={onDec} disabled={disabled || !canDec}>
        <MinusIcon />
      </button>
      <div className="l3-stepper__val" aria-live="polite">
        {caption ? <span className="l3-stepper__cap">{caption}</span> : null}
        <span className="l3-stepper__num">{value}</span>
      </div>
      <button type="button" className="l3-round" aria-label={`Tambah ${label}`} onClick={onInc} disabled={disabled || !canInc}>
        <PlusIcon />
      </button>
    </div>
  );
}
