const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** Rp186.400 · −Rp1.200 (minus asli, bukan tanda hubung) */
export function rp(n: number): string {
  const s = `Rp${nf.format(Math.abs(Math.round(n)))}`;
  return n < 0 ? `−${s}` : s;
}

/** +Rp1.200 / −Rp1.200 / Rp0 */
export function rpSigned(n: number): string {
  if (n > 0) return `+${rp(n)}`;
  return rp(n);
}

/** 0,9623 → "96,2%" */
export function pct(x: number, digits = 1): string {
  if (!Number.isFinite(x)) return '–';
  return `${(x * 100).toFixed(digits).replace('.', ',')}%`;
}

/** angka dengan pemisah ribuan titik */
export function num(n: number): string {
  return nf.format(n);
}

/** Angka untuk KaTeX: koma desimal dibungkus {,} supaya tidak diberi spasi. */
export function texPct(x: number, digits = 1): string {
  return `${(x * 100).toFixed(digits).replace('.', '{,}')}\\%`;
}
export function texRp(n: number): string {
  const s = `\\text{Rp}${nf.format(Math.abs(Math.round(n)))}`;
  return n < 0 ? `-${s}` : s;
}
export function texNum(x: number, digits = 3): string {
  return x.toFixed(digits).replace('.', '{,}');
}
