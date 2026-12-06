// Format angka untuk Level 3: teks biasa (id-ID) dan versi KaTeX.
import { fmtNum, fmtPct } from '../../../lib/math';

/** Persen dengan d desimal, ",0" di belakang dibuang: 0.96 → "96%", 0.943 → "94,3%". */
export function pct(x: number, d = 1): string {
  const s = fmtPct(x, d);
  return d > 0 ? s.replace(new RegExp(`,0{${d}}%$`), '%') : s;
}

/** Angka biasa dengan desimal yang dipangkas: 1.9 → "1,9", 2 → "2". */
export function num(x: number, d = 2): string {
  const s = fmtNum(x, d);
  return d > 0 ? s.replace(/,?0+$/, '') : s;
}

/** Rupiah ringkas: 12_500_000 → "Rp12,5 jt", 250_000 → "Rp250rb". */
export function rpShort(x: number): string {
  const a = Math.abs(x);
  const sign = x < 0 ? '−' : '';
  if (a >= 1_000_000) return `${sign}Rp${num(a / 1_000_000, 1)} jt`;
  if (a >= 1_000) return `${sign}Rp${num(a / 1_000, 1)}rb`;
  return `${sign}Rp${Math.round(a)}`;
}

/** Angka untuk KaTeX: koma desimal harus ditulis {,} supaya tidak diberi spasi. */
export function texNum(x: number, d = 0): string {
  return fmtNum(x, d).replace(/,/g, '{,}');
}

/** Persen untuk KaTeX: 0.154 → "15{,}4\%". */
export function texPct(x: number, d = 1): string {
  return pct(x, d).replace('%', '\\%').replace(/,/g, '{,}').replace('−', '-');
}

/** Rupiah untuk KaTeX: −1200 → "-\text{Rp}1.200". */
export function texRp(x: number): string {
  const sign = x < 0 ? '-' : '';
  return `${sign}\\text{Rp}${fmtNum(Math.abs(Math.round(x)), 0)}`;
}

/** Seperti texNum, tapi nol di belakang dibuang: 0.4 → "0{,}4", 0.475 → "0{,}475". */
export function texNumT(x: number, d = 3): string {
  return num(x, d).replace(/,/g, '{,}');
}

/** Daftar odds tanpa duplikat, urut seperti di tiket: [1.9, 2.1, 1.9] → "1,90 / 2,10". */
export function oddsList(odds: number[]): string {
  const seen: number[] = [];
  for (const o of odds) if (!seen.includes(o)) seen.push(o);
  return seen.map((o) => o.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })).join(' / ');
}
