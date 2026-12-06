// Monte Carlo banyak pemain di satu mesin. Dipotong per irisan waktu supaya UI tidak beku.
import { buildStrips, playRound, type SlotConfig, type Sym } from '../../../lib/slot';
import { mulberry32, type Rng } from '../../../lib/rng';

export interface CrowdParams {
  players: number;
  capital: number;
  bet: number;
  maxRounds: number;
  seed: number;
}

export interface PlayerOutcome {
  final: number;
  rounds: number;
  wagered: number;
  won: number;
}

// [KODE INTI] Satu pemain: putar terus sampai saldo tidak cukup untuk taruhan berikutnya
// (bangkrut) atau batas putaran tercapai. Uang menang ikut diputar lagi.
export function simulatePlayer(cfg: SlotConfig, strips: Sym[][], rng: Rng, capital: number, bet: number, maxRounds: number): PlayerOutcome {
  let bal = capital;
  let rounds = 0;
  let wagered = 0;
  let won = 0;
  while (rounds < maxRounds && bal >= bet) {
    const r = playRound(cfg, strips, bet, rng);
    bal += r.total - bet;
    wagered += bet;
    won += r.total;
    rounds++;
  }
  return { final: bal, rounds, wagered, won };
}

export const BIN_COUNT = 12;

export interface CrowdSummary {
  players: number;
  capital: number;
  bet: number;
  maxRounds: number;
  seed: number;
  /** saldo akhir < taruhan */
  bankrupt: number;
  /** saldo akhir ≥ 2 × modal */
  bigWin: number;
  /** saldo akhir > modal */
  ahead: number;
  median: number;
  /** bins[0] = bangkrut, bins[1..10] = selang selebar modal/5, bins[11] = ≥ 2 × modal */
  bins: number[];
  totalWagered: number;
  totalWon: number;
  /** laba bandar = Σ taruhan − Σ hadiah = Σ (modal − saldo akhir) */
  houseProfit: number;
  avgWagered: number;
  avgRounds: number;
}

export function binIndex(final: number, capital: number, bet: number): number {
  if (final < bet) return 0;
  if (final >= 2 * capital) return BIN_COUNT - 1;
  const w = (2 * capital) / (BIN_COUNT - 2);
  return Math.min(BIN_COUNT - 2, 1 + Math.floor(final / w));
}

export function summarize(outcomes: PlayerOutcome[], p: CrowdParams): CrowdSummary {
  const bins = new Array(BIN_COUNT).fill(0);
  let bankrupt = 0;
  let bigWin = 0;
  let ahead = 0;
  let totalWagered = 0;
  let totalWon = 0;
  let totalRounds = 0;
  for (const o of outcomes) {
    bins[binIndex(o.final, p.capital, p.bet)]++;
    if (o.final < p.bet) bankrupt++;
    if (o.final >= 2 * p.capital) bigWin++;
    if (o.final > p.capital) ahead++;
    totalWagered += o.wagered;
    totalWon += o.won;
    totalRounds += o.rounds;
  }
  const finals = outcomes.map((o) => o.final).sort((a, b) => a - b);
  const n = finals.length;
  const median = n === 0 ? 0 : n % 2 ? finals[(n - 1) / 2] : (finals[n / 2 - 1] + finals[n / 2]) / 2;
  return {
    players: n,
    capital: p.capital,
    bet: p.bet,
    maxRounds: p.maxRounds,
    seed: p.seed,
    bankrupt,
    bigWin,
    ahead,
    median,
    bins,
    totalWagered,
    totalWon,
    houseProfit: totalWagered - totalWon,
    avgWagered: n ? totalWagered / n : 0,
    avgRounds: n ? totalRounds / n : 0,
  };
}

/** Jalankan sinkron (untuk test dan jumlah kecil). */
export function runCrowdSync(cfg: SlotConfig, p: CrowdParams): CrowdSummary {
  const strips = buildStrips(cfg, p.seed);
  const rng = mulberry32(p.seed ^ 0x9e3779b9);
  const out: PlayerOutcome[] = [];
  for (let i = 0; i < p.players; i++) out.push(simulatePlayer(cfg, strips, rng, p.capital, p.bet, p.maxRounds));
  return summarize(out, p);
}

/** Beri giliran ke browser. MessageChannel tetap jalan di tab tersembunyi (tidak seperti rAF). */
export function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      ch.port1.close();
      resolve();
    };
    ch.port2.postMessage(0);
  });
}

export interface RunHandle {
  cancelled: boolean;
}

/** Sama seperti runCrowdSync, tapi dipotong per ±12 ms dan melapor kemajuan 0..1. */
export async function runCrowd(cfg: SlotConfig, p: CrowdParams, onProgress: (done: number) => void, handle: RunHandle): Promise<CrowdSummary | null> {
  const strips = buildStrips(cfg, p.seed);
  const rng = mulberry32(p.seed ^ 0x9e3779b9);
  const out: PlayerOutcome[] = [];
  while (out.length < p.players) {
    const t0 = performance.now();
    while (out.length < p.players && performance.now() - t0 < 12) {
      out.push(simulatePlayer(cfg, strips, rng, p.capital, p.bet, p.maxRounds));
    }
    onProgress(out.length / p.players);
    await yieldToBrowser();
    if (handle.cancelled) return null;
  }
  return summarize(out, p);
}
