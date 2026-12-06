import katex from 'katex';
import { useMemo } from 'react';

/** Rumus KaTeX (display mode). Input selalu string buatan kode sendiri, bukan input pengguna. */
export function Tex({ expr, label }: { expr: string; label?: string }) {
  const html = useMemo(
    () => katex.renderToString(expr, { displayMode: true, throwOnError: false, strict: 'ignore', output: 'htmlAndMathml' }),
    [expr],
  );
  return <div className="k-formula" role="math" aria-label={label} dangerouslySetInnerHTML={{ __html: html }} />;
}
