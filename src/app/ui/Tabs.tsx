import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import './ui.css';

/**
 * Tabs: tablist yang aksesibel (panah kiri/kanan, Home/End; roving tabindex).
 *
 * Props:
 *   tabs: { id: string; label: string }[]   daftar tab, urut tampil
 *   value: string                            id tab aktif
 *   onChange: (id: string) => void           dipanggil saat tab dipilih
 *   label: string                            aria-label tablist, mis. "Bagian Level 1"
 *   world?: 'paper' | 'casino'               paper = segmen abu (Level 1–2); casino = pil, aktif emas. Default 'paper'
 *   idPrefix?: string                        prefix id untuk menghubungkan tab ↔ panel. Default 'tab'
 *
 * Pasangkan tiap panel dengan TabPanel ({ idPrefix?, id, children }) supaya aria-controls/aria-labelledby cocok:
 *   <Tabs tabs={T} value={tab} onChange={setTab} label="Bagian Level 3" world="casino" idPrefix="l3" />
 *   <TabPanel idPrefix="l3" id={tab}>...</TabPanel>
 */
export interface TabItem {
  id: string;
  label: string;
}

export interface TabsProps {
  tabs: TabItem[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  world?: 'paper' | 'casino';
  idPrefix?: string;
}

export function Tabs({ tabs, value, onChange, label, world = 'paper', idPrefix = 'tab' }: TabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = tabs.findIndex((t) => t.id === value);
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div
      className={world === 'casino' ? 'ui-tabs ui-tabs--casino' : 'ui-tabs'}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {tabs.map((t, i) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${t.id}`}
            aria-selected={on}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={on ? 0 : -1}
            className="ui-tab"
            onClick={() => onChange(t.id)}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * TabPanel: panel untuk satu tab. Props: id (= id tab), idPrefix? (sama dengan Tabs), children, className?
 * tabIndex=-1 supaya bisa jadi target fokus (tombol "Lanjut", skip-link) tanpa masuk urutan Tab.
 */
export function TabPanel({
  id,
  idPrefix = 'tab',
  children,
  className,
}: {
  id: string;
  idPrefix?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${id}`}
      aria-labelledby={`${idPrefix}-tab-${id}`}
      tabIndex={-1}
      className={className}
    >
      {children}
    </div>
  );
}
