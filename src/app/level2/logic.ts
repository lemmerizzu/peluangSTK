// Logika Level 2: togel 2D/3D/4D, tiket bolak-balik, kaidah penggandaan. Murni supaya bisa dites.
import { distinctArrangements } from '../../lib/math';
import { mulberry32, randInt } from '../../lib/rng';

export type TogelType = '2D' | '3D' | '4D';

export interface TogelSpec {
  digits: number;
  /** Banyak nomor yang mungkin = 10^digits */
  n: number;
  /** Hadiah kalau tembus, kali harga tiket. Angka pasaran yang umum beredar. */
  pay: number;
  ticket: string;
}

export const TOGEL: Record<TogelType, TogelSpec> = {
  '2D': { digits: 2, n: 100, pay: 70, ticket: '23' },
  '3D': { digits: 3, n: 1000, pay: 400, ticket: '123' },
  '4D': { digits: 4, n: 10000, pay: 3000, ticket: '1234' },
};

/** Harga satu tiket (rekaan): 10.000 tiket = Rp100 juta, seperti di mockup. */
export const TICKET_PRICE = 10_000;
export const TICKETS_PER_RUN = 10_000;

export interface TogelRun {
  seed: number;
  tickets: number;
  hits: number;
  paid: number;
  back: number;
}

// [KODE INTI] Simulasi togel sungguhan: tiap tiket menebak nomor acak, tiap undian mengeluarkan nomor acak.
// Tembus kalau sama. Harapan: hits ≈ tickets / n, uang balik ≈ pay / n dari uang yang dibayar.
export function simulateTogel(type: TogelType, tickets: number, seed: number): TogelRun {
  const { n, pay } = TOGEL[type];
  const rng = mulberry32(seed);
  let hits = 0;
  for (let i = 0; i < tickets; i++) {
    const guess = randInt(rng, n);
    const draw = randInt(rng, n);
    if (guess === draw) hits++;
  }
  return { seed, tickets, hits, paid: tickets * TICKET_PRICE, back: hits * pay * TICKET_PRICE };
}

// [KODE INTI] Nilai harapan uang balik per tiket: E[balik] = P(tembus) × hadiah.
export function expectedBack(type: TogelType, price = TICKET_PRICE): number {
  const { n, pay } = TOGEL[type];
  return (1 / n) * pay * price;
}

/** Semua susunan berbeda dari digit-digit sebuah nomor (untuk tiket bolak-balik), urut naik. */
export function distinctPermutations(digits: string): string[] {
  const out = new Set<string>();
  const chars = digits.split('');
  const used = new Array(chars.length).fill(false);
  const cur: string[] = [];
  function rec() {
    if (cur.length === chars.length) {
      out.add(cur.join(''));
      return;
    }
    for (let i = 0; i < chars.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      cur.push(chars[i]);
      rec();
      cur.pop();
      used[i] = false;
    }
  }
  rec();
  return [...out].sort();
}

export interface BolakBalik {
  /** Banyak nomor yang ditutup = permutasi unsur sama (Dalil 4). */
  k: number;
  /** Banyak tiap digit, mis. 1123 -> [2,1,1] */
  parts: number[];
  cost: number;
  pHit: number;
  expectedBack: number;
  /** Rata-rata uang balik ÷ biaya. Selalu pay/n, tidak tergantung k. */
  ratio: number;
}

// [KODE INTI] Tiket bolak-balik 4D: menutup k susunan, membayar k tiket. Peluang naik k kali, biaya juga k kali,
// jadi rasio balik tetap pay/n = 3.000/10.000 = 30%.
export function bolakBalik(digits: string, price = TICKET_PRICE): BolakBalik {
  const { n, pay } = TOGEL['4D'];
  const counts = new Map<string, number>();
  for (const d of digits) counts.set(d, (counts.get(d) ?? 0) + 1);
  const parts = [...counts.values()].sort((a, b) => b - a);
  const k = Number(distinctArrangements(digits));
  const cost = k * price;
  const pHit = k / n;
  const exp = pHit * pay * price;
  return { k, parts, cost, pHit, expectedBack: exp, ratio: exp / cost };
}

/** Kaidah penggandaan: hasil kali banyak cara tiap sel. */
export function multiplyRule(ns: number[]): bigint {
  return ns.reduce((acc, x) => acc * BigInt(x), 1n);
}
