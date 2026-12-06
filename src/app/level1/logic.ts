// Logika Level 1: himpunan simbol, ruang sampel, slot mini. Murni (tanpa React) supaya bisa dites.
import { randInt, type Rng } from '../../lib/rng';

export type SymbolId = 'lemon' | 'ceri' | 'semangka' | 'tujuh' | 'lonceng' | 'bintang';

export const SYMBOL_NAMES: Record<SymbolId, string> = {
  lemon: 'Lemon',
  ceri: 'Ceri',
  semangka: 'Semangka',
  tujuh: 'Tujuh',
  lonceng: 'Lonceng',
  bintang: 'Bintang',
};

/** Ruang sampel satu gulungan slot mini: 6 simbol. Urutan = urutan tampil di Venn. */
export const S: SymbolId[] = ['lemon', 'ceri', 'semangka', 'tujuh', 'lonceng', 'bintang'];
/** A = simbol buah */
export const A: SymbolId[] = ['lemon', 'ceri', 'semangka'];
/** B = simbol merah */
export const B: SymbolId[] = ['ceri', 'semangka', 'tujuh'];

export type SetOp = 'and' | 'or' | 'min' | 'xor' | 'comp';

// [KODE INTI] Operasi himpunan pada S: irisan, gabungan, selisih, beda setangkup, komplemen.
export function applyOp(op: SetOp, a: SymbolId[] = A, b: SymbolId[] = B, s: SymbolId[] = S): SymbolId[] {
  const inA = (x: SymbolId) => a.includes(x);
  const inB = (x: SymbolId) => b.includes(x);
  switch (op) {
    case 'and':
      return s.filter((x) => inA(x) && inB(x));
    case 'or':
      return s.filter((x) => inA(x) || inB(x));
    case 'min':
      return s.filter((x) => inA(x) && !inB(x));
    case 'xor':
      return s.filter((x) => inA(x) !== inB(x));
    case 'comp':
      return s.filter((x) => !inA(x));
  }
}

/** Simbol untuk ruang sampel 2 gulungan mini (3 simbol per gulungan). */
export const MINI: SymbolId[] = ['ceri', 'lemon', 'tujuh'];

export type Pair = readonly [SymbolId, SymbolId];

export function pairKey(p: Pair): string {
  return `${p[0]}-${p[1]}`;
}

// [KODE INTI] Ruang sampel dua gulungan: semua pasangan berurutan (gulungan 1, gulungan 2) = 3 × 3 = 9.
export function sampleSpace(symbols: SymbolId[] = MINI): Pair[] {
  const out: Pair[] = [];
  for (const a of symbols) for (const b of symbols) out.push([a, b] as const);
  return out;
}

/** Kejadian A di ruang sampel mini: dua simbol kembar. */
export function isTwin(p: Pair): boolean {
  return p[0] === p[1];
}

export interface SlotTally {
  spins: number;
  sevens: number;
}

/** Satu putaran slot mini 3 gulungan × 6 simbol, tiap simbol sama mungkin. */
export function spinOnce(rng: Rng): [SymbolId, SymbolId, SymbolId] {
  return [S[randInt(rng, 6)], S[randInt(rng, 6)], S[randInt(rng, 6)]];
}

export function isTripleSeven(r: readonly SymbolId[]): boolean {
  return r.length === 3 && r.every((x) => x === 'tujuh');
}

/** Peluang teori tiga Tujuh: (1/6)^3 = 1/216. */
export const P_TRIPLE_SEVEN = 1 / 216;

// [KODE INTI] Putar n kali, hitung frekuensi tiga Tujuh. onSample dipanggil tiap `every` putaran untuk grafik.
export function spinMany(
  rng: Rng,
  n: number,
  start: SlotTally,
  onSample?: (t: SlotTally) => void,
  every = 1,
): { tally: SlotTally; last: [SymbolId, SymbolId, SymbolId] } {
  let spins = start.spins;
  let sevens = start.sevens;
  let last: [SymbolId, SymbolId, SymbolId] = ['lemon', 'lemon', 'lemon'];
  for (let i = 0; i < n; i++) {
    last = spinOnce(rng);
    spins++;
    if (isTripleSeven(last)) sevens++;
    if (onSample && (spins % every === 0 || i === n - 1)) onSample({ spins, sevens });
  }
  return { tally: { spins, sevens }, last };
}

/** Tempat yang sedang diisi pengguna saat menyusun ruang sampel. `first` = simbol gulungan 1. */
export type FillSlot =
  | { method: 'daftar'; first: SymbolId }
  | { method: 'pohon'; first: SymbolId }
  | { method: 'tabel'; first: SymbolId; col: SymbolId };

export type FillResult = { ok: true; pair: Pair } | { ok: false; reason: 'kolom' | 'dobel'; pair: Pair };

// [KODE INTI] Validasi satu hasil (gulungan 1, gulungan 2) yang disusun pengguna: di tabel, gulungan 2 harus sama
// dengan kolomnya; di semua cara, pasangan yang sudah ada di S ditolak (tiap hasil cukup ditulis sekali).
export function fillSlot(slot: FillSlot, second: SymbolId, found: readonly string[]): FillResult {
  const pair = [slot.first, second] as const;
  if (slot.method === 'tabel' && second !== slot.col) return { ok: false, reason: 'kolom', pair };
  if (found.includes(pairKey(pair))) return { ok: false, reason: 'dobel', pair };
  return { ok: true, pair };
}

/** Batas putaran per jam sebelum dua jam boleh dibandingkan (di bawah ini beda acaknya masih terlalu besar). */
export const COMPARE_AT = 1000;

// [KODE INTI] Rentang wajar frekuensi relatif k/n untuk n putaran: p ± 2 simpangan baku binomial,
// σ = √(p(1 − p)/n). Kira-kira 95% hasil acak jatuh di dalamnya.
export function fairRange(n: number, p: number = P_TRIPLE_SEVEN): { lo: number; hi: number } {
  if (n <= 0) return { lo: 0, hi: 1 };
  const sd = Math.sqrt((p * (1 - p)) / n);
  return { lo: Math.max(0, p - 2 * sd), hi: Math.min(1, p + 2 * sd) };
}

export function inFairRange(t: SlotTally, p: number = P_TRIPLE_SEVEN): boolean {
  if (t.spins <= 0) return true;
  const f = t.sevens / t.spins;
  const { lo, hi } = fairRange(t.spins, p);
  return f >= lo - 1e-12 && f <= hi + 1e-12;
}

export interface JamPoint<J extends string> {
  jam: J;
  freq: number;
  inRange: boolean;
}

/**
 * Bandingkan jam main yang sudah diputar minimal COMPARE_AT kali. Null kalau belum ada dua jam seperti itu,
 * supaya beda acak dari sedikit putaran tidak terbaca sebagai "bukti" jam gacor.
 */
export function jamComparison<J extends string>(
  perJam: Partial<Record<J, SlotTally>>,
  order: readonly J[],
  minSpins: number = COMPARE_AT,
): { low: JamPoint<J>; high: JamPoint<J>; outside: J[] } | null {
  const pts: JamPoint<J>[] = [];
  for (const j of order) {
    const t = perJam[j];
    if (!t || t.spins < minSpins) continue;
    pts.push({ jam: j, freq: t.sevens / t.spins, inRange: inFairRange(t) });
  }
  if (pts.length < 2) return null;
  let low = pts[0];
  let high = pts[0];
  for (const x of pts) {
    if (x.freq < low.freq) low = x;
    if (x.freq > high.freq) high = x;
  }
  if (low === high) high = pts.find((x) => x !== low)!;
  return { low, high, outside: pts.filter((x) => !x.inRange).map((x) => x.jam) };
}
