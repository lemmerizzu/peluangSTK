// Versi lokal Level 3 dari komponen bersama `Formula` (src/app/ui, dibuat builder B1).
// Props sama persis dengan brief: integrator cukup mengganti import-nya.
//
// <Formula tex="P(A) = \frac{n(A)}{n(S)}" display />
//   tex: string      sumber LaTeX (KaTeX)
//   display?: bool   true = mode display (baris sendiri, rata tengah), false = inline
import katex from 'katex';
import { useMemo } from 'react';

export function Formula({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore' }), [tex, display]);
  const Tag = display ? 'div' : 'span';
  return <Tag className={display ? 'l3-formula l3-formula--display' : 'l3-formula'} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default Formula;
