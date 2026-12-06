import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng';
import {
  CONFIG_BAIT,
  CONFIG_STANDARD,
  CONFIG_TIGHT,
  SCATTER,
  analyze,
  buildStrips,
  evaluate,
  playRound,
  stripLength,
  type SlotConfig,
  type Sym,
} from './slot';

describe('RTP tiap mode mesin (eksak dari analyze)', () => {
  it('STANDARD sekitar 96%', () => {
    const { rtp } = analyze(CONFIG_STANDARD);
    expect(rtp).toBeGreaterThanOrEqual(0.955);
    expect(rtp).toBeLessThanOrEqual(0.965);
  });

  it('BAIT (akun baru) di atas 100%', () => {
    const { rtp } = analyze(CONFIG_BAIT);
    expect(rtp).toBeGreaterThanOrEqual(1.05);
    expect(rtp).toBeLessThanOrEqual(1.25);
  });

  it('TIGHT (diketatkan) sekitar 85%', () => {
    const { rtp } = analyze(CONFIG_TIGHT);
    expect(rtp).toBeGreaterThanOrEqual(0.84);
    expect(rtp).toBeLessThanOrEqual(0.86);
  });

  it('urutan mode: TIGHT < STANDARD < BAIT', () => {
    expect(analyze(CONFIG_TIGHT).rtp).toBeLessThan(analyze(CONFIG_STANDARD).rtp);
    expect(analyze(CONFIG_STANDARD).rtp).toBeLessThan(analyze(CONFIG_BAIT).rtp);
  });
});

describe('near miss tetap dipertahankan', () => {
  for (const [name, cfg] of [
    ['STANDARD', CONFIG_STANDARD],
    ['BAIT', CONFIG_BAIT],
    ['TIGHT', CONFIG_TIGHT],
  ] as const) {
    it(`${name}: petir lebih banyak di gulungan 1–3 daripada 4–5`, () => {
      const early = Math.min(...cfg.counts.slice(0, 3).map((c) => c.BOLT));
      const late = Math.max(...cfg.counts.slice(3).map((c) => c.BOLT));
      expect(early).toBeGreaterThan(late);
      const a = analyze(cfg);
      // tepat dua petir jauh lebih sering daripada bonus (≥ 3 petir)
      expect(a.pNearMiss).toBeGreaterThan(3 * a.pFreeSpins);
    });

    it(`${name}: strip disusun sehingga maksimal satu petir terlihat per gulungan`, () => {
      const strips = buildStrips(cfg);
      strips.forEach((strip, r) => {
        expect(strip.length).toBe(stripLength(cfg.counts[r]));
        for (let stop = 0; stop < strip.length; stop++) {
          let n = 0;
          for (let row = 0; row < 3; row++) if (strip[(stop + row) % strip.length] === SCATTER) n++;
          expect(n).toBeLessThanOrEqual(1);
        }
      });
    });
  }
});

describe('evaluate', () => {
  const row = (s: Sym): Sym[] => [s, s, s];
  it('LDW: tiga Ceri di satu line dibayar di bawah taruhan', () => {
    const grid: Sym[][] = [
      ['STAR', 'CHERRY', 'LEMON'],
      ['GEM', 'CHERRY', 'LEMON'],
      ['BELL', 'CHERRY', 'STAR'],
      ['LEMON', 'STAR', 'GEM'],
      ['STAR', 'GEM', 'BELL'],
    ];
    const r = evaluate(CONFIG_STANDARD, grid, 2000);
    expect(r.win).toBe(800); // 2 × (2000 / 5)
    expect(r.ldw).toBe(true);
  });

  it('near miss: tepat dua petir', () => {
    const grid: Sym[][] = [
      ['BOLT', 'GEM', 'LEMON'],
      ['STAR', 'BOLT', 'LEMON'],
      row('BELL'),
      row('CROWN'),
      row('STAR'),
    ];
    const r = evaluate(CONFIG_STANDARD, grid, 2000);
    expect(r.scatterCount).toBe(2);
    expect(r.nearMiss).toBe(true);
    expect(r.triggered).toBe(false);
  });

  it('kemenangan selalu rupiah bulat untuk taruhan kelipatan Rp1.000', () => {
    const strips = buildStrips(CONFIG_STANDARD);
    const rng = mulberry32(99);
    for (let i = 0; i < 5000; i++) {
      for (const bet of [1000, 2000, 5000, 10000]) {
        const { total } = playRound(CONFIG_STANDARD, strips, bet, rng);
        expect(Number.isInteger(total)).toBe(true);
      }
    }
  });
});

function monteCarloRtp(cfg: SlotConfig, rounds: number, seed: number): number {
  const strips = buildStrips(cfg);
  const rng = mulberry32(seed);
  let bet = 0;
  let win = 0;
  for (let i = 0; i < rounds; i++) {
    const { total } = playRound(cfg, strips, 1000, rng);
    bet += 1000;
    win += total;
  }
  return win / bet;
}

describe('Monte Carlo', () => {
  it('RTP empiris STANDARD (250.000 putaran berseed) dalam ±1,5 poin persen dari analyze()', () => {
    const exact = analyze(CONFIG_STANDARD).rtp;
    const empirical = monteCarloRtp(CONFIG_STANDARD, 250_000, 20261207);
    expect(Math.abs(empirical - exact)).toBeLessThanOrEqual(0.015);
  });
});
