import type { ReactNode } from 'react';
import { PenIcon } from '../ui/icons';
import './shell.css';

/** Catatan ralat PDF bergaya coretan pulpen merah dosen. */
export function RalatNote({ slide, children }: { slide: number; children: ReactNode }) {
  return (
    <p className="sh-ralat" id={`ralat-${slide}`}>
      <span className="sh-ralat__head">
        <PenIcon size={16} />
        <b>Ralat slide {slide}.</b>
      </span>{' '}
      {children} <a href={`/ralat#slide-${slide}`}>Lihat di halaman Ralat</a>
    </p>
  );
}
