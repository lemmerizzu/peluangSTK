// Kartu penjelasan versi X-ray (oranye di atas coklat gelap), khusus tab Mesin.
// Urutannya sama dengan ExplainCard: hasil, rumus, Artinya, Di judol.
import type { ReactNode } from 'react';
import { Formula } from '../ui/Formula';

interface Props {
  label: string;
  result: ReactNode;
  tex?: string;
  meaning: ReactNode;
  judol?: ReactNode;
  children?: ReactNode;
}

export function XrayCard({ label, result, tex, meaning, judol, children }: Props) {
  return (
    <section className="l3-xcard" aria-label={label}>
      <p className="l3-xcard__result">{result}</p>
      {tex ? (
        <div className="l3-xcard__tex">
          <Formula tex={tex} display />
        </div>
      ) : null}
      {children}
      <p className="l3-xcard__body">
        <b>Artinya.</b> {meaning}
      </p>
      {judol ? (
        <p className="l3-xcard__body">
          <b>Di judol.</b> {judol}
        </p>
      ) : null}
    </section>
  );
}
