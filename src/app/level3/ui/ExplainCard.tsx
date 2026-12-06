// Versi lokal Level 3 dari komponen bersama `ExplainCard` (src/app/ui, dibuat builder B1).
// Props sama persis dengan brief: integrator cukup mengganti import-nya.
//
// Pola "coba dulu, penjelasan setelahnya":
//   unlocked: boolean        false → kotak garis putus-putus + gembok + lockText
//   lockText: ReactNode      kapan penjelasan terbuka ("Penjelasannya terbuka setelah ...")
//   result: ReactNode        (1) kalimat hasil tegas
//   tex?: string             (2) rumus KaTeX, tampil di kotak sendiri
//   meaning: ReactNode       (3) isi paragraf "Artinya." (2–3 kalimat)
//   judol?: ReactNode        (4) isi paragraf "Di judol."
//   world?: 'paper' | 'casino'   default 'paper'
import type { ReactNode } from 'react';
import { Formula } from './Formula';
import { LockIcon } from './icons';

export interface ExplainCardProps {
  unlocked: boolean;
  lockText: ReactNode;
  result: ReactNode;
  tex?: string;
  meaning: ReactNode;
  judol?: ReactNode;
  world?: 'paper' | 'casino';
}

export function ExplainCard({ unlocked, lockText, result, tex, meaning, judol, world = 'paper' }: ExplainCardProps) {
  if (!unlocked) {
    return (
      <section className={`l3-explain l3-explain--locked l3-explain--${world}`} aria-label="Pahami (terkunci)">
        <LockIcon />
        <p>{lockText}</p>
      </section>
    );
  }
  return (
    <section className={`l3-explain l3-explain--${world}`} aria-label="Pahami">
      <p className="l3-explain__result">{result}</p>
      {tex ? (
        <div className="l3-explain__tex">
          <Formula tex={tex} display />
        </div>
      ) : null}
      <p className="l3-explain__body">
        <b>Artinya.</b> {meaning}
      </p>
      {judol ? (
        <p className="l3-explain__body">
          <b>Di judol.</b> {judol}
        </p>
      ) : null}
    </section>
  );
}

export default ExplainCard;
