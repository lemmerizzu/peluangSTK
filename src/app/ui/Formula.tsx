import { useMemo } from 'react';
import katex from 'katex';
import './ui.css';

/**
 * Formula: render rumus KaTeX.
 *
 * Props:
 *   tex: string          sumber LaTeX, mis. "P(A) = \\frac{n(A)}{n(S)}"
 *   display?: boolean    true = mode display (blok, bisa geser horizontal kalau kepanjangan); default false (inline)
 *   label?: string       teks aria-label pengganti (opsional; default KaTeX sudah memberi MathML untuk pembaca layar)
 *
 * Formula TIDAK memberi kotak. Untuk "rumus di kotak sendiri" pakai FormulaBox
 * (props sama + world?: 'paper' | 'casino'), atau ExplainCard yang sudah membungkusnya.
 * Warna mengikuti `color` induk.
 */
export function Formula({ tex, display = false, label }: { tex: string; display?: boolean; label?: string }) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        output: 'htmlAndMathml',
        trust: false,
        strict: 'ignore',
      }),
    [tex, display],
  );
  const Tag = display ? 'div' : 'span';
  return (
    <Tag
      className={display ? 'ui-formula ui-formula--display' : 'ui-formula'}
      aria-label={label}
      role={label ? 'math' : undefined}
      // KaTeX dengan trust:false hanya menghasilkan markup rumus; sumber tex berasal dari kode app, bukan input pengguna.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * FormulaBox: Formula mode display di kotak sendiri (latar kertas / felt).
 *
 * Props:
 *   tex: string
 *   world?: 'paper' | 'casino'   default 'paper'; di dalam [data-world="casino"] otomatis gelap juga
 *   label?: string
 */
export function FormulaBox({ tex, world = 'paper', label }: { tex: string; world?: 'paper' | 'casino'; label?: string }) {
  return (
    <div className={world === 'casino' ? 'ui-formula-box ui-formula-box--casino' : 'ui-formula-box'}>
      <Formula tex={tex} display label={label} />
    </div>
  );
}
