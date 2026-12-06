// Mesin slot 5 gulungan × 3 baris, 5 payline.
// Semua peluang dihitung EKSAK dari isi gulungan (reel strip) — inilah "rahasia dapur" bandar.
import { poissonBinomial } from './math';
import { mulberry32, randInt, shuffle, type Rng } from './rng';

export type Sym = 'SEVEN' | 'GEM' | 'CROWN' | 'BELL' | 'STAR' | 'LEMON' | 'CHERRY' | 'BOLT';
export const LINE_SYMS: Sym[] = ['SEVEN', 'GEM', 'CROWN', 'BELL', 'STAR', 'LEMON', 'CHERRY'];
export const SCATTER: Sym = 'BOLT';
export const ALL_SYMS: Sym[] = [...LINE_SYMS, SCATTER];

export const SYM_NAME: Record<Sym, string> = {
  SEVEN: 'Tujuh',
  GEM: 'Berlian',
  CROWN: 'Mahkota',
  BELL: 'Lonceng',
  STAR: 'Bintang',
  LEMON: 'Lemon',
  CHERRY: 'Ceri',
  BOLT: 'Petir (scatter)',
};

export const REELS = 5;
export const ROWS = 3;

/** Payline: indeks baris (0 atas, 1 tengah, 2 bawah) di tiap gulungan. */
export const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
];

export interface SlotConfig {
  /** counts[reel][sym] = berapa kali simbol muncul di strip gulungan itu */
  counts: Record<Sym, number>[];
  /** pengali taruhan per-line untuk 3/4/5 simbol sama berurutan dari kiri */
  pays: Record<Exclude<Sym, 'BOLT'>, [number, number, number]>;
  /** pengali TOTAL taruhan untuk 3/4/5 scatter di mana saja */
  scatterPays: [number, number, number];
  freeSpins: number;
  freeSpinMult: number;
}

export const DEFAULT_PAYS: SlotConfig['pays'] = {
  SEVEN: [50, 250, 1000],
  GEM: [25, 100, 400],
  CROWN: [15, 50, 200],
  BELL: [10, 30, 100],
  STAR: [5, 15, 50],
  LEMON: [3, 8, 25],
  CHERRY: [2, 5, 15],
};

function c(SEVEN: number, GEM: number, CROWN: number, BELL: number, STAR: number, LEMON: number, CHERRY: number, BOLT: number) {
  return { SEVEN, GEM, CROWN, BELL, STAR, LEMON, CHERRY, BOLT };
}

// [KODE INTI] Isi gulungan = "rahasia dapur" bandar. Semua strip panjangnya 30, dan petir (scatter)
// selalu 2-2-2-1-1: lebih banyak di gulungan 1–3 daripada 4–5, jadi "dua petir, dikit lagi bonus"
// (near miss) jauh lebih sering daripada bonusnya. Yang membedakan mode hanya jumlah Ceri/Lemon
// di gulungan awal: makin banyak Ceri, makin sering kemenangan kecil (kebanyakan di bawah taruhan).
// RTP eksak dari analyze(): STANDARD ≈ 96,2%, BAIT ≈ 119%, TIGHT ≈ 84,8% (diuji di slot.test.ts).

/**
 * Mode "resmi" ±96% RTP. Perhatikan: scatter sengaja lebih banyak di gulungan 1–3
 * daripada 4–5 → "hampir dapat bonus" (near miss) jauh lebih sering daripada bonusnya.
 */
export const CONFIG_STANDARD: SlotConfig = {
  counts: [
    c(1, 1, 1, 3, 3, 5, 14, 2),
    c(1, 1, 1, 3, 3, 5, 14, 2),
    c(1, 1, 1, 3, 4, 5, 13, 2),
    c(1, 1, 1, 3, 3, 3, 17, 1),
    c(1, 2, 2, 5, 6, 6, 7, 1),
  ],
  pays: DEFAULT_PAYS,
  scatterPays: [2, 10, 50],
  freeSpins: 10,
  freeSpinMult: 2,
};

/** Mode "akun baru": gulungan 1–4 dilonggarkan (Ceri lebih banyak) supaya pemain baru merasa "gacor". RTP > 100%. */
export const CONFIG_BAIT: SlotConfig = {
  ...CONFIG_STANDARD,
  counts: [
    c(1, 1, 1, 3, 3, 4, 15, 2),
    c(1, 1, 1, 3, 3, 4, 15, 2),
    c(1, 1, 1, 3, 3, 4, 15, 2),
    c(1, 1, 1, 2, 3, 4, 17, 1),
    c(1, 2, 2, 5, 6, 6, 7, 1),
  ],
};

/** Mode "diketatkan": setelah pemain terpancing. RTP ≈ 85%. */
export const CONFIG_TIGHT: SlotConfig = {
  ...CONFIG_STANDARD,
  counts: [
    c(1, 1, 1, 3, 4, 5, 13, 2),
    c(1, 1, 1, 3, 4, 5, 13, 2),
    c(1, 1, 1, 3, 4, 5, 13, 2),
    c(1, 1, 1, 3, 3, 4, 16, 1),
    c(1, 2, 2, 5, 6, 6, 7, 1),
  ],
};

export function stripLength(counts: Record<Sym, number>): number {
  return ALL_SYMS.reduce((a, s) => a + counts[s], 0);
}

/** q[reel][sym] = P(simbol s tampil di satu baris tertentu pada gulungan itu) = c/L */
export function symbolProbs(cfg: SlotConfig): Record<Sym, number>[] {
  return cfg.counts.map((cnt) => {
    const L = stripLength(cnt);
    const out = {} as Record<Sym, number>;
    for (const s of ALL_SYMS) out[s] = cnt[s] / L;
    return out;
  });
}

export interface Analysis {
  /** P(tepat k simbol s berurutan dari kiri di SATU line) */
  lineProb: Record<string, [number, number, number]>;
  /** kontribusi RTP per simbol (dari line) */
  lineRtpBySym: Record<string, number>;
  lineRtp: number;
  /** P(scatter terlihat di gulungan i) */
  scatterReelProb: number[];
  /** distribusi jumlah gulungan yang memuat scatter */
  scatterDist: number[];
  scatterRtp: number;
  baseRtp: number;
  pFreeSpins: number;
  freeSpinRtp: number;
  rtp: number;
  houseEdge: number;
  /** P(near miss) = tepat 2 scatter */
  pNearMiss: number;
}

/**
 * [KODE INTI] RTP eksak:
 * - Satu line: gulungan saling bebas ⇒ P(k sama) = q1·q2·…·qk·(1−q_{k+1})
 * - Semua line: linearitas ekspektasi, walau antar-line TIDAK bebas.
 * - Scatter: jumlah gulungan berscatter ~ Poisson-binomial(3c_i/L_i).
 */
// [KODE INTI] RTP eksak dari isi gulungan (aturan perkalian kejadian bebas + linearitas ekspektasi).
export function analyze(cfg: SlotConfig): Analysis {
  const q = symbolProbs(cfg);
  const lineProb: Analysis['lineProb'] = {};
  const lineRtpBySym: Analysis['lineRtpBySym'] = {};
  let lineRtp = 0;
  for (const s of LINE_SYMS) {
    const probs: [number, number, number] = [0, 0, 0];
    for (let k = 3; k <= 5; k++) {
      let p = 1;
      for (let i = 0; i < k; i++) p *= q[i][s];
      if (k < 5) p *= 1 - q[k][s];
      probs[k - 3] = p;
    }
    lineProb[s] = probs;
    const pays = cfg.pays[s as Exclude<Sym, 'BOLT'>];
    // taruhan per line = total/5, dan ada 5 line ⇒ RTP line = Σ P·pay (per unit taruhan line)
    const contrib = probs[0] * pays[0] + probs[1] * pays[1] + probs[2] * pays[2];
    lineRtpBySym[s] = contrib;
    lineRtp += contrib;
  }
  const scatterReelProb = cfg.counts.map((cnt) => Math.min(1, (ROWS * cnt.BOLT) / stripLength(cnt)));
  const scatterDist = poissonBinomial(scatterReelProb);
  const scatterRtp = scatterDist[3] * cfg.scatterPays[0] + scatterDist[4] * cfg.scatterPays[1] + scatterDist[5] * cfg.scatterPays[2];
  const baseRtp = lineRtp + scatterRtp;
  const pFreeSpins = scatterDist[3] + scatterDist[4] + scatterDist[5];
  const freeSpinRtp = pFreeSpins * cfg.freeSpins * cfg.freeSpinMult * baseRtp;
  const rtp = baseRtp + freeSpinRtp;
  return {
    lineProb,
    lineRtpBySym,
    lineRtp,
    scatterReelProb,
    scatterDist,
    scatterRtp,
    baseRtp,
    pFreeSpins,
    freeSpinRtp,
    rtp,
    houseEdge: 1 - rtp,
    pNearMiss: scatterDist[2],
  };
}

/** Susun strip: scatter diberi jarak ≥ 3 (maks. 1 terlihat per gulungan), sisanya diacak. */
export function buildStrips(cfg: SlotConfig, seed = 7): Sym[][] {
  const rng = mulberry32(seed);
  return cfg.counts.map((cnt) => {
    const L = stripLength(cnt);
    const others: Sym[] = [];
    for (const s of LINE_SYMS) for (let i = 0; i < cnt[s]; i++) others.push(s);
    const filled = shuffle(others, rng);
    const strip: (Sym | null)[] = new Array(L).fill(null);
    for (let j = 0; j < cnt.BOLT; j++) strip[Math.floor((j * L) / cnt.BOLT)] = SCATTER;
    let k = 0;
    for (let i = 0; i < L; i++) if (strip[i] === null) strip[i] = filled[k++];
    return strip as Sym[];
  });
}

export interface LineWin {
  line: number;
  sym: Sym;
  count: number;
  pay: number;
}

export interface SpinResult {
  stops: number[];
  grid: Sym[][]; // grid[reel][row]
  lineWins: LineWin[];
  scatterCount: number;
  scatterPay: number;
  triggered: boolean;
  /** total kemenangan (rupiah) termasuk pengali free spin */
  win: number;
  bet: number;
  /** menang < taruhan tapi tetap "dirayakan" */
  ldw: boolean;
  /** tepat 2 scatter — "dikit lagi bonus!" */
  nearMiss: boolean;
}

export function gridFromStops(strips: Sym[][], stops: number[]): Sym[][] {
  return strips.map((strip, r) => {
    const L = strip.length;
    return [0, 1, 2].map((row) => strip[(stops[r] + row) % L]);
  });
}

export function evaluate(cfg: SlotConfig, grid: Sym[][], bet: number, mult = 1): Omit<SpinResult, 'stops'> {
  const lineBet = bet / PAYLINES.length;
  const lineWins: LineWin[] = [];
  PAYLINES.forEach((pl, li) => {
    const first = grid[0][pl[0]];
    if (first === SCATTER) return;
    let count = 1;
    while (count < REELS && grid[count][pl[count]] === first) count++;
    if (count >= 3) {
      const pay = cfg.pays[first as Exclude<Sym, 'BOLT'>][count - 3] * lineBet * mult;
      lineWins.push({ line: li, sym: first, count, pay });
    }
  });
  let scatterCount = 0;
  for (let r = 0; r < REELS; r++) if (grid[r].includes(SCATTER)) scatterCount++;
  const scatterPay = scatterCount >= 3 ? cfg.scatterPays[scatterCount - 3] * bet * mult : 0;
  const win = lineWins.reduce((a, w) => a + w.pay, 0) + scatterPay;
  return {
    grid,
    lineWins,
    scatterCount,
    scatterPay,
    triggered: scatterCount >= 3,
    win,
    bet,
    ldw: win > 0 && win < bet,
    nearMiss: scatterCount === 2,
  };
}

export function spin(cfg: SlotConfig, strips: Sym[][], bet: number, rng: Rng, mult = 1): SpinResult {
  const stops = strips.map((s) => randInt(rng, s.length));
  return { stops, ...evaluate(cfg, gridFromStops(strips, stops), bet, mult) };
}

// [KODE INTI] Satu "putaran berbayar" lengkap: spin dasar + seluruh free spin bila terpicu.
export function playRound(cfg: SlotConfig, strips: Sym[][], bet: number, rng: Rng): { base: SpinResult; total: number; free: number } {
  const base = spin(cfg, strips, bet, rng);
  let total = base.win;
  let free = 0;
  if (base.triggered) {
    for (let i = 0; i < cfg.freeSpins; i++) {
      const fs = spin(cfg, strips, bet, rng, cfg.freeSpinMult);
      total += fs.win;
      free += fs.win;
    }
  }
  return { base, total, free };
}
