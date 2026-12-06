import type { ReactNode } from 'react';
import { FormulaBox } from './Formula';
import { LockIcon } from './icons';
import './ui.css';

/**
 * ExplainCard: kartu penjelasan "coba dulu, penjelasan setelahnya".
 *
 * Props (nama wajib dari brief):
 *   unlocked: boolean              false = kotak putus-putus + ikon gembok berisi lockText
 *   lockText: ReactNode            kapan penjelasan terbuka, mis. "Penjelasannya terbuka setelah kamu menekan ∩."
 *   result: ReactNode              (1) kalimat hasil tegas
 *   tex?: string                   (2) rumus KaTeX (mode display) di kotak sendiri; boleh dikosongkan
 *   meaning: ReactNode             (3) isi paragraf "Artinya." (label tebal ditambahkan otomatis)
 *   judol: ReactNode               (4) isi paragraf "Di judol." (label tebal ditambahkan otomatis)
 *   world?: 'paper' | 'casino'     default 'paper'
 *
 * Props tambahan (opsional):
 *   resultTone?: 'ink' | 'loss' | 'good'   warna kalimat hasil (default 'ink'; loss = merah pulpen / --loss)
 *   note?: ReactNode               catatan kecil di bawah (label jujur "angka contoh", sumber, dll.)
 *   children?: ReactNode           isi ekstra di antara "Di judol." dan note
 *   label?: string                 aria-label section (default "Pahami")
 */
export interface ExplainCardProps {
  unlocked: boolean;
  lockText: ReactNode;
  result: ReactNode;
  tex?: string;
  meaning: ReactNode;
  judol: ReactNode;
  world?: 'paper' | 'casino';
  resultTone?: 'ink' | 'loss' | 'good';
  note?: ReactNode;
  children?: ReactNode;
  label?: string;
}

export function ExplainCard({
  unlocked,
  lockText,
  result,
  tex,
  meaning,
  judol,
  world = 'paper',
  resultTone = 'ink',
  note,
  children,
  label = 'Pahami',
}: ExplainCardProps) {
  const casino = world === 'casino';
  if (!unlocked) {
    return (
      <section className={casino ? 'ui-lock ui-lock--casino' : 'ui-lock'} aria-label={label}>
        <LockIcon />
        <p>{lockText}</p>
      </section>
    );
  }
  const tone = resultTone === 'ink' ? '' : ` ui-explain__result--${resultTone}`;
  return (
    <section className={casino ? 'ui-explain ui-explain--casino' : 'ui-explain'} aria-label={label} aria-live="polite">
      <p className={`ui-explain__result${tone}`}>{result}</p>
      {tex ? <FormulaBox tex={tex} world={world} /> : null}
      <p className="ui-explain__p">
        <b>Artinya.</b> {meaning}
      </p>
      <p className="ui-explain__p">
        <b>Di judol.</b> {judol}
      </p>
      {children}
      {note ? <p className="ui-explain__note">{note}</p> : null}
    </section>
  );
}
