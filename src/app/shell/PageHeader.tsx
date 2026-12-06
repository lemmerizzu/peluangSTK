import type { ReactNode } from 'react';
import { ChevronLeft } from '../ui/icons';
import './shell.css';

export function LevelBadge({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span role="img" aria-label={`Level ${level}`} className={`sh-badge sh-badge--${level}`}>
      {level}
    </span>
  );
}

/** Header halaman: tombol kembali, judul, lencana level, dan (opsional) tab. */
export function PageHeader({
  title,
  level,
  backHref = '/',
  backLabel = 'Kembali ke beranda',
  tabs,
}: {
  title: string;
  level?: 1 | 2 | 3;
  backHref?: string;
  backLabel?: string;
  tabs?: ReactNode;
}) {
  return (
    <header className="sh-head">
      <div className="sh-head__inner">
        <div className="sh-head__row">
          <a href={backHref} className="sh-back" aria-label={backLabel}>
            <ChevronLeft />
          </a>
          <h1>{title}</h1>
          {level ? <LevelBadge level={level} /> : null}
        </div>
        {tabs ? <div className="sh-head__tabs">{tabs}</div> : null}
      </div>
    </header>
  );
}
