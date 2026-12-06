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
