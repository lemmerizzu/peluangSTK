import { describe, expect, it } from 'vitest';
import { ruinProbability } from '../../../lib/math';
import { mulberry32 } from '../../../lib/rng';
import { analyze, buildStrips, CONFIG_STANDARD, evaluate, playRound, type Sym } from '../../../lib/slot';
import { bayesTree, posterior } from './bayes';
import { binIndex, runCrowdSync, simulatePlayer, summarize } from './crowd';
import { pct, texNum, texPct, texRp } from './format';
import { parlayHitProb, parlayMultiplier, parlayRtp, simulateParlay } from './parlay';
import { applyRound, classify, emptySession, sessionNet, sessionRtp, winningCells, type Round } from './session';

describe('Bayes', () => {
  it('default founder: prior 0,4, likelihood 0,6 dan 0,165 → 0,708 kalau menang', () => {
    const t = bayesTree({ prior: 0.4, likeBait: 0.6, likeNormal: 0.165 });
    expect(t.baitWin).toBeCloseTo(0.24, 10);
    expect(t.normalWin).toBeCloseTo(0.099, 10);
    expect(t.pWin).toBeCloseTo(0.339, 10);
    expect(t.postIfWin).toBeCloseTo(0.24 / 0.339, 10);
    expect(t.postIfWin).toBeCloseTo(0.708, 3);
    // daun pohon berjumlah 1
    expect(t.baitWin + t.baitLose + t.normalWin + t.normalLose).toBeCloseTo(1, 12);
  });

  it('kalah di awal menurunkan peluang dipancing', () => {
    const input = { prior: 0.4, likeBait: 0.6, likeNormal: 0.165 };
    const post = posterior(input, false);
    expect(post).toBeCloseTo((0.4 * 0.4) / (0.4 * 0.4 + 0.6 * 0.835), 10);
    expect(post).toBeLessThan(0.4);
  });

  it('likelihood sama → posterior = prior (hasil tidak memberi informasi)', () => {
    expect(posterior({ prior: 0.3, likeBait: 0.5, likeNormal: 0.5 }, true)).toBeCloseTo(0.3, 12);
  });

  it('kasus tepi tidak menghasilkan NaN', () => {
    expect(posterior({ prior: 0, likeBait: 0, likeNormal: 0 }, true)).toBe(0);
    expect(posterior({ prior: 1, likeBait: 1, likeNormal: 1 }, false)).toBe(0);
  });
});

describe("Gambler's ruin", () => {
  it('p = 0,486, a = 50, N = 100 → P(bangkrut) ≈ 0,9427', () => {
    expect(ruinProbability(0.486, 50, 100)).toBeCloseTo(0.9427, 4);
  });
  it('permainan adil: P(bangkrut) = 1 − a/N', () => {
    expect(ruinProbability(0.5, 50, 100)).toBeCloseTo(0.5, 10);
  });
});

describe('Parlay', () => {
  it('RTP 5 tim odds 1,90 = 0,95^5 = 77,4%', () => {
    const odds = [1.9, 1.9, 1.9, 1.9, 1.9];
    expect(parlayRtp(odds)).toBeCloseTo(Math.pow(0.95, 5), 12);
    expect(pct(parlayRtp(odds))).toBe('77,4%');
    expect(parlayHitProb(5)).toBeCloseTo(1 / 32, 12);
    expect(parlayMultiplier(odds)).toBeCloseTo(24.76099, 4);
  });

  it('odds berbeda per tim dikalikan satu per satu', () => {
    expect(parlayRtp([2, 1.5], 0.5)).toBeCloseTo(1 * 0.75, 12);
  });

  it('simulasi 200.000 tiket mendekati teori', () => {
    const odds = [1.9, 1.9, 1.9];
    const sim = simulateParlay(odds, 200_000, 10_000, mulberry32(42));
    expect(sim.paidIn).toBe(200_000 * 10_000);
    expect(sim.hits / sim.tickets).toBeCloseTo(1 / 8, 2);
    expect(Math.abs(sim.rtp - parlayRtp(odds))).toBeLessThan(0.02);
  });
});

describe('Ringkasan sesi', () => {
  const bet = 2000;
  const strips = buildStrips(CONFIG_STANDARD, 11);

  it('klasifikasi hadiah terhadap taruhan', () => {
    expect(classify(0, bet)).toBe('loss');
    expect(classify(800, bet)).toBe('ldw');
    expect(classify(2000, bet)).toBe('even');
    expect(classify(2400, bet)).toBe('profit');
  });

  it('LDW dan near miss dihitung dari grid buatan', () => {
    // Baris tengah Ceri-Ceri-Ceri → 2 × (2000/5) = 800 < 2000 (LDW).
    // Petir di gulungan 1 dan 2 (baris atas) → tepat 2 scatter (near miss).
    const g: Sym[][] = [
      ['BOLT', 'CHERRY', 'STAR'],
      ['BOLT', 'CHERRY', 'BELL'],
      ['LEMON', 'CHERRY', 'GEM'],
      ['STAR', 'SEVEN', 'CROWN'],
      ['GEM', 'LEMON', 'BELL'],
    ];
    const ev = evaluate(CONFIG_STANDARD, g, bet);
    const round: Round = { base: { stops: [0, 0, 0, 0, 0], ...ev }, total: ev.win, free: 0 };
    expect(ev.win).toBe(CONFIG_STANDARD.pays.CHERRY[0] * (bet / 5));
    const s = applyRound(emptySession(), round, bet);
    expect(s.ldw).toBe(1);
    expect(s.lights).toBe(1);
    expect(s.profits).toBe(0);
    expect(s.nearMiss).toBe(1);
    expect(s.lastLdw).toEqual({ win: ev.win, bet });
    expect([...winningCells(round.base)].sort()).toEqual(['0-1', '1-1', '2-1']);
  });

  it('ringkasan 2.000 putaran playRound konsisten', () => {
    const rng = mulberry32(99);
    let s = emptySession();
    let ldw = 0;
    let near = 0;
    let lights = 0;
    let profit = 0;
    let won = 0;
    for (let i = 0; i < 2000; i++) {
      const r = playRound(CONFIG_STANDARD, strips, bet, rng);
      s = applyRound(s, r, bet);
      if (r.total > 0) lights++;
      if (r.total > 0 && r.total < bet) ldw++;
      if (r.total > bet) profit++;
      if (r.base.scatterCount === 2) near++;
      won += r.total;
    }
    expect(s.rounds).toBe(2000);
    expect(s.wagered).toBe(2000 * bet);
    expect(s.won).toBeCloseTo(won, 6);
    expect(s.ldw).toBe(ldw);
    expect(s.nearMiss).toBe(near);
    expect(s.lights).toBe(lights);
    expect(s.profits).toBe(profit);
    expect(s.lights).toBe(s.ldw + s.even + s.profits);
    expect(s.rtpPath).toHaveLength(2000);
    expect(s.rtpPath[1999]).toBeCloseTo(sessionRtp(s), 12);
    expect(sessionNet(s)).toBeCloseTo(won - 2000 * bet, 6);
    // frekuensi near miss di sesi mendekati P(tepat 2 scatter) teori
    const a = analyze(CONFIG_STANDARD);
    expect(Math.abs(near / 2000 - a.scatterDist[2])).toBeLessThan(0.04);
  });
});

describe('Monte Carlo pemain', () => {
  it('bin histogram', () => {
    expect(binIndex(0, 100_000, 2000)).toBe(0);
    expect(binIndex(1999, 100_000, 2000)).toBe(0);
    expect(binIndex(2000, 100_000, 2000)).toBe(1);
    expect(binIndex(100_000, 100_000, 2000)).toBe(6);
    expect(binIndex(199_999, 100_000, 2000)).toBe(10);
    expect(binIndex(200_000, 100_000, 2000)).toBe(11);
  });

  it('pemain berhenti saat saldo kurang dari taruhan atau batas putaran', () => {
    const strips = buildStrips(CONFIG_STANDARD, 3);
    const o = simulatePlayer(CONFIG_STANDARD, strips, mulberry32(1), 10_000, 2000, 1000);
    expect(o.final === o.final).toBe(true);
    expect(o.rounds <= 1000).toBe(true);
    if (o.rounds < 1000) expect(o.final).toBeLessThan(2000);
    expect(o.final).toBeCloseTo(10_000 + o.won - o.wagered, 6);
  });

  it('laba bandar = Σ (modal − saldo akhir) dan bin berjumlah n', () => {
    const p = { players: 200, capital: 100_000, bet: 2000, maxRounds: 300, seed: 5 };
    const s = runCrowdSync(CONFIG_STANDARD, p);
    expect(s.players).toBe(200);
    expect(s.bins.reduce((a, b) => a + b, 0)).toBe(200);
    expect(s.bins[0]).toBe(s.bankrupt);
    expect(s.bins[11]).toBe(s.bigWin);
    expect(s.houseProfit).toBeCloseTo(s.totalWagered - s.totalWon, 6);
  });

  it('median ganjil/genap', () => {
    const p = { players: 0, capital: 10, bet: 1, maxRounds: 1, seed: 0 };
    const mk = (f: number) => ({ final: f, rounds: 1, wagered: 1, won: 0 });
    expect(summarize([mk(1), mk(5), mk(3)], p).median).toBe(3);
    expect(summarize([mk(1), mk(5), mk(3), mk(7)], p).median).toBe(4);
  });
});

describe('Format', () => {
  it('persen dan KaTeX', () => {
    expect(pct(0.96)).toBe('96%');
    expect(pct(0.9427)).toBe('94,3%');
    expect(texPct(0.154)).toBe('15{,}4\\%');
    expect(texNum(0.95, 2)).toBe('0{,}95');
    expect(texRp(-1200)).toBe('-\\text{Rp}1.200');
  });
});
