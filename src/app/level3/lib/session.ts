// Ringkasan sesi mesin slot: menghitung LDW, near miss, dan RTP sesi dari hasil playRound.
import { PAYLINES, type SpinResult } from '../../../lib/slot';

export interface Round {
  base: SpinResult;
  total: number;
  free: number;
}

export interface SessionStats {
  rounds: number;
  /** total uang yang diputar */
  wagered: number;
  /** total uang yang kembali (termasuk free spin) */
  won: number;
  /** putaran yang menyalakan lampu MENANG (hadiah > 0) */
  lights: number;
  /** putaran yang benar-benar untung (hadiah > taruhan) */
  profits: number;
  /** kalah yang menyamar jadi menang: 0 < hadiah < taruhan */
  ldw: number;
  /** hadiah = taruhan: lampu menyala, saldo tidak berubah */
  even: number;
  /** tepat 2 petir: "dikit lagi bonus" */
  nearMiss: number;
  /** ≥ 3 petir: free spin terpicu */
  bonus: number;
  /** RTP sesi kumulatif setelah tiap putaran (won/wagered) */
  rtpPath: number[];
  /** contoh LDW terakhir untuk ditampilkan di rumus */
  lastLdw: { win: number; bet: number } | null;
}

export function emptySession(): SessionStats {
  return { rounds: 0, wagered: 0, won: 0, lights: 0, profits: 0, ldw: 0, even: 0, nearMiss: 0, bonus: 0, rtpPath: [], lastLdw: null };
}

// [KODE INTI] Klasifikasi tiap putaran: lampu MENANG menyala kalau hadiah > 0, padahal
// "untung beneran" baru terjadi kalau hadiah > taruhan. Selisihnya adalah LDW (Dixon dkk. 2010).
export function classify(total: number, bet: number): 'loss' | 'ldw' | 'even' | 'profit' {
  if (total <= 0) return 'loss';
  if (total < bet) return 'ldw';
  if (total === bet) return 'even';
  return 'profit';
}

export function applyRound(s: SessionStats, round: Round, bet: number): SessionStats {
  const kind = classify(round.total, bet);
  const wagered = s.wagered + bet;
  const won = s.won + round.total;
  return {
    rounds: s.rounds + 1,
    wagered,
    won,
    lights: s.lights + (kind === 'loss' ? 0 : 1),
    profits: s.profits + (kind === 'profit' ? 1 : 0),
    ldw: s.ldw + (kind === 'ldw' ? 1 : 0),
    even: s.even + (kind === 'even' ? 1 : 0),
    nearMiss: s.nearMiss + (round.base.scatterCount === 2 ? 1 : 0),
    bonus: s.bonus + (round.base.triggered ? 1 : 0),
    rtpPath: [...s.rtpPath, won / wagered],
    lastLdw: kind === 'ldw' ? { win: round.total, bet } : s.lastLdw,
  };
}

export function sessionRtp(s: SessionStats): number {
  return s.wagered > 0 ? s.won / s.wagered : 0;
}

export function sessionNet(s: SessionStats): number {
  return s.won - s.wagered;
}

/** Sel yang termasuk garis menang: kunci "reel-row". */
export function winningCells(base: SpinResult | null): Set<string> {
  const out = new Set<string>();
  if (!base) return out;
  for (const w of base.lineWins) {
    for (let r = 0; r < w.count; r++) out.add(`${r}-${PAYLINES[w.line][r]}`);
  }
  return out;
}
