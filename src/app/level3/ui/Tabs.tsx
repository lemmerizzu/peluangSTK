// Versi lokal Level 3 dari komponen bersama `Tabs` (src/app/ui, dibuat builder B1).
// Brief tidak merinci props Tabs, jadi API ini tebakan; kalau B1 berbeda, integrator
// menyesuaikan pemanggilan di level3/index.tsx (satu tempat saja).
//
//   tabs: { id: string; label: string }[]
//   active: string                 id tab yang terpilih
//   onChange: (id: string) => void
//   label: string                  aria-label tablist
//   world?: 'paper' | 'casino'
//   idPrefix?: string              prefiks id tab/panel untuk aria-controls
//
// Keyboard: panah kiri/kanan, Home/End (pola WAI-ARIA tabs, aktivasi otomatis).
import { useRef, type KeyboardEvent } from 'react';

export interface TabItem {
  id: string;
  label: string;
}

export interface TabsProps {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  label: string;
  world?: 'paper' | 'casino';
  idPrefix?: string;
}

export function Tabs({ tabs, active, onChange, label, world = 'paper', idPrefix = 'tab' }: TabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    if (j < 0) return;
    e.preventDefault();
    onChange(tabs[j].id);
    refs.current[j]?.focus();
  };
  return (
    <div className={`l3-tabs l3-tabs--${world}`} role="tablist" aria-label={label}>
      {tabs.map((t, i) => {
        const sel = t.id === active;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-${t.id}`}
            aria-selected={sel}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={sel ? 0 : -1}
            className="l3-tab"
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
