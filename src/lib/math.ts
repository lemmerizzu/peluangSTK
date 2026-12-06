// Kombinatorika & util peluang. BigInt dipakai agar faktorial besar tetap eksak.

export function factorial(n: number): bigint {
  if (n < 0 || !Number.isInteger(n)) throw new Error('n harus bilangan bulat ≥ 0');
  let r = 1n;
  for (let i = 2n; i <= BigInt(n); i++) r *= i;
  return r;
}

/** Permutasi r dari n benda berbeda: n!/(n−r)! (Dalil 2) */
export function nPr(n: number, r: number): bigint {
  if (r > n || r < 0) return 0n;
  let out = 1n;
  for (let i = n - r + 1; i <= n; i++) out *= BigInt(i);
  return out;
}

/** Kombinasi r dari n benda berbeda: n!/(r!(n−r)!) */
export function nCr(n: number, r: number): bigint {
  if (r > n || r < 0) return 0n;
  r = Math.min(r, n - r);
  let num = 1n;
  let den = 1n;
  for (let i = 0; i < r; i++) {
    num *= BigInt(n - i);
    den *= BigInt(i + 1);
  }
  return num / den;
}

/** Permutasi siklis n benda: (n−1)! (Dalil 3, versi yang benar) */
export function circular(n: number): bigint {
  return n <= 0 ? 0n : factorial(n - 1);
}

/** Multinomial / permutasi unsur sama: n!/(n1!·n2!·…·nk!) (Dalil 4 & 5) */
export function multinomial(parts: number[]): bigint {
  const n = parts.reduce((a, b) => a + b, 0);
  let den = 1n;
  for (const p of parts) den *= factorial(p);
  return factorial(n) / den;
}

/** Banyaknya susunan berbeda dari digit sebuah angka (untuk togel "bolak-balik"). */
export function distinctArrangements(digits: string): bigint {
  const counts = new Map<string, number>();
  for (const d of digits) counts.set(d, (counts.get(d) ?? 0) + 1);
  return multinomial([...counts.values()]);
}

export function fmtBig(n: bigint): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function fmtNum(n: number, digits = 0): string {
  return n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtRp(n: number): string {
  const sign = n < 0 ? '−' : '';
  return `${sign}Rp${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
}

export function fmtPct(p: number, digits = 2): string {
  return `${(p * 100).toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

/** Pecahan sederhana a/b */
export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function fraction(a: number, b: number): string {
  if (b === 0) return '—';
  const g = gcd(a, b) || 1;
  return `${a / g}/${b / g}`;
}

/** Peluang juara (gambler's ruin): mulai dari a unit, target N unit, peluang menang tiap ronde p. */
export function ruinProbability(p: number, a: number, N: number): number {
  if (a <= 0) return 1;
  if (a >= N) return 0;
  const q = 1 - p;
  if (Math.abs(p - q) < 1e-12) return 1 - a / N;
  const r = q / p;
  // P(mencapai N) = (1 − r^a)/(1 − r^N); hindari overflow untuk r besar.
  const logR = Math.log(r);
  if (logR * N > 700) {
    // r^N sangat besar → P(menang) ≈ r^(a−N)
    return 1 - Math.exp(logR * (a - N));
  }
  const win = (1 - Math.pow(r, a)) / (1 - Math.pow(r, N));
  return 1 - win;
}

/** Fungsi distribusi kumulatif normal baku Φ(z) */
export function normCdf(z: number): number {
  // Abramowitz–Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) *
      Math.exp(-(z * z) / 2);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

/** Distribusi Poisson-binomial: P(K = k) untuk K = jumlah keberhasilan percobaan bebas dengan peluang ps[i]. */
export function poissonBinomial(ps: number[]): number[] {
  let dist = [1];
  for (const p of ps) {
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((v, k) => {
      next[k] += v * (1 - p);
      next[k + 1] += v * p;
    });
    dist = next;
  }
  return dist;
}
