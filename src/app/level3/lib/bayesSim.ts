// Simulasi untuk tab Bayes: satu sesi 30 putaran, pilihan mesin tersembunyi, dan perkiraan
// likelihood P(untung setelah 30 putaran | mesin) dari banyak sesi.
import { mulberry32 } from '../../../lib/rng';
import { buildStrips, playRound, type SlotConfig } from '../../../lib/slot';
import { yieldToBrowser, type RunHandle } from './crowd';

export const BAYES_ROUNDS = 30;
export const BAYES_CAPITAL = 60_000;
export const BAYES_BET = 2000;

// Konstanta XOR berbeda untuk tiap aliran acak (pola crowd.ts), supaya pilihan mesin,
// urutan gulungan, dan hasil putaran tidak memakai deret acak yang sama.
const SEED_PICK = 0x85ebca6b;
const SEED_SESSION = 0x2545f491;
const SEED_EMPIRICAL = 0xc2b2ae35;

// [KODE INTI] Mesin dipilih acak sesuai prior: dengan peluang P(memancing) kamu mendapat
// mesin pancing, sisanya mesin normal. Pilihannya disembunyikan sampai kamu membukanya.
export function pickBait(seed: number, prior: number): boolean {
  return mulberry32(seed ^ SEED_PICK)() < prior;
}

/** Saldo setelah tiap putaran (indeks 0 = modal awal). */
export function sessionPath(cfg: SlotConfig, seed: number): number[] {
  const strips = buildStrips(cfg, seed);
  const rng = mulberry32(seed ^ SEED_SESSION);
  const path = [BAYES_CAPITAL];
  let bal = BAYES_CAPITAL;
  for (let i = 0; i < BAYES_ROUNDS; i++) {
    bal += playRound(cfg, strips, BAYES_BET, rng).total - BAYES_BET;
    path.push(bal);
  }
  return path;
}

/** "Menang awal" = saldo di atas modal setelah 30 putaran. */
export function wonEarly(path: number[]): boolean {
  return path[BAYES_ROUNDS] > BAYES_CAPITAL;
}

function oneSession(cfg: SlotConfig, strips: ReturnType<typeof buildStrips>, rng: () => number): boolean {
  let bal = BAYES_CAPITAL;
  for (let i = 0; i < BAYES_ROUNDS; i++) bal += playRound(cfg, strips, BAYES_BET, rng).total - BAYES_BET;
  return bal > BAYES_CAPITAL;
}

/** Perkiraan P(menang awal | mesin) dari n sesi (sinkron, untuk test). */
export function empiricalSync(cfg: SlotConfig, n: number, seed: number): number {
  const strips = buildStrips(cfg, seed);
  const rng = mulberry32(seed ^ SEED_EMPIRICAL);
  let wins = 0;
  for (let k = 0; k < n; k++) if (oneSession(cfg, strips, rng)) wins++;
  return wins / n;
}

/** Sama seperti empiricalSync, tapi dipotong per ±12 ms supaya UI tidak beku. */
export async function empirical(cfg: SlotConfig, n: number, seed: number, handle: RunHandle): Promise<number | null> {
  const strips = buildStrips(cfg, seed);
  const rng = mulberry32(seed ^ SEED_EMPIRICAL);
  let wins = 0;
  let k = 0;
  while (k < n) {
    const t0 = performance.now();
    while (k < n && performance.now() - t0 < 12) {
      if (oneSession(cfg, strips, rng)) wins++;
      k++;
    }
    await yieldToBrowser();
    if (handle.cancelled) return null;
  }
  return wins / n;
}
