// Mix parlay: tiket tembus hanya kalau SEMUA tim menang. Tiap pertandingan kejadian bebas.
import type { Rng } from '../../../lib/rng';

// [KODE INTI] Kejadian bebas ⇒ P(semua tembus) = Π pᵢ, hadiah = taruhan × Π oddsᵢ,
// jadi RTP parlay = Π (pᵢ × oddsᵢ). Potongan bandar per tim ikut berlipat.
export function parlayRtp(odds: number[], p = 0.5): number {
  return odds.reduce((acc, o) => acc * p * o, 1);
}

export function parlayHitProb(k: number, p = 0.5): number {
  return Math.pow(p, k);
}

export function parlayMultiplier(odds: number[]): number {
  return odds.reduce((acc, o) => acc * o, 1);
}

export interface ParlaySim {
  tickets: number;
  hits: number;
  paidIn: number;
  paidOut: number;
  rtp: number;
}

export function simulateParlay(odds: number[], tickets: number, stake: number, rng: Rng, p = 0.5): ParlaySim {
  const mult = parlayMultiplier(odds);
  let hits = 0;
  for (let t = 0; t < tickets; t++) {
    let all = true;
    for (let i = 0; i < odds.length; i++) {
      if (rng() >= p) {
        all = false;
        break;
      }
    }
    if (all) hits++;
  }
  const paidIn = tickets * stake;
  const paidOut = hits * stake * mult;
  return { tickets, hits, paidIn, paidOut, rtp: paidIn > 0 ? paidOut / paidIn : 0 };
}
