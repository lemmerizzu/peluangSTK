import { useEffect, useRef, type ReactNode } from 'react';
import { TabPanel, Tabs } from '../ui/Tabs';
import { PageHeader } from './PageHeader';
import { getParam, setParam, useLocation } from './router';
import './shell.css';

export interface LevelTab {
  id: string;
  label: string;
  /** go(id) pindah ke tab lain (untuk tombol "Lanjut"). */
  render: (go: (id: string) => void) => ReactNode;
}

/**
 * Halaman level bertab. Tab aktif disimpan di ?tab= supaya bisa ditautkan (mis. dari halaman Ralat).
 * Semua panel tetap terpasang (yang tidak aktif disembunyikan) supaya hasil simulasi tidak hilang saat pindah tab.
 */
export function LevelPage({ level, title, tabs }: { level: 1 | 2; title: string; tabs: LevelTab[] }) {
  const loc = useLocation();
  const asked = getParam(loc, 'tab');
  const active = tabs.some((t) => t.id === asked) ? (asked as string) : tabs[0].id;
  const prefix = `l${level}`;

  const pendingFocus = useRef<string | null>(null);

  // Klik tab: fokus tetap di tab (Tabs sendiri yang mengatur fokus untuk panah kiri/kanan).
  const select = (id: string) => {
    setParam('tab', id);
  };

  // Tombol "Lanjut": pindah tab, gulir ke atas, lalu fokus ke panel baru supaya fokus tidak jatuh ke <body>.
  const go = (id: string) => {
    pendingFocus.current = id;
    setParam('tab', id);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (pendingFocus.current !== active) return;
    pendingFocus.current = null;
    document.getElementById(`${prefix}-panel-${active}`)?.focus({ preventScroll: true });
  }, [active, prefix]);

  useEffect(() => {
    document.title = `Level ${level} · ${title} · PeluangSTK`;
  }, [level, title]);

  return (
    <div className="sh-page">
      <a className="sh-skip" href={`#${prefix}-panel-${active}`}>
        Langsung ke isi
      </a>
      <PageHeader
        title={title}
        level={level}
        tabs={<Tabs tabs={tabs} value={active} onChange={select} label={`Bagian Level ${level}`} idPrefix={prefix} />}
      />
      <main className="sh-main">
        {tabs.map((t) => (
          <div key={t.id} hidden={t.id !== active}>
            <TabPanel id={t.id} idPrefix={prefix}>
              {t.render(go)}
            </TabPanel>
          </div>
        ))}
      </main>
    </div>
  );
}
