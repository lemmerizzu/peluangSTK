// State mesin "Petir Emas": saldo, taruhan, animasi putar, auto 100×, ticker palsu, X-ray.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mulberry32, randomSeed, type Rng } from '../../../lib/rng';
import { ALL_SYMS, buildStrips, CONFIG_STANDARD, gridFromStops, playRound, type Sym } from '../../../lib/slot';
import { applyRound, emptySession, type Round, type SessionStats } from '../lib/session';

export const START_BALANCE = 200_000;
export const BETS = [1000, 2000, 3000, 5000, 10_000];
export const XRAY_AFTER = 20;
export const AUTO_COUNT = 100;

const FAKE_USERS = ['user***88', 'gacor***21', 'ri***07', 'bang***99', 'putri***12', 'sultan***04', 'dimas***55', 'ayu***31'];

function fakeTicker(): { user: string; amount: number; rtp: number } {
  const user = FAKE_USERS[Math.floor(Math.random() * FAKE_USERS.length)];
  // Angka acak, sengaja tidak tersambung ke mesin (inilah yang dibongkar X-ray).
  const amount = Math.round((1 + Math.random() * 49) * 10) * 100_000;
  const rtp = 0.95 + Math.random() * 0.039;
  return { user, amount, rtp };
}

export interface SlotMachine {
  seed: number;
  strips: Sym[][];
  balance: number;
  bet: number;
  setBetIndex: (i: number) => void;
  betIndex: number;
  stats: SessionStats;
  last: Round | null;
  grid: Sym[][];
  spinningReels: boolean[];
  busy: boolean;
  spin: () => void;
  auto: number;
  toggleAuto: () => void;
  xray: boolean;
  xrayReady: boolean;
  toggleXray: () => void;
  refills: number;
  refill: () => void;
  ticker: { user: string; amount: number; rtp: number };
}

export function useSlotMachine(): SlotMachine {
  const [seed] = useState(() => randomSeed());
  const strips = useMemo(() => buildStrips(CONFIG_STANDARD, seed), [seed]);
  const rngRef = useRef<Rng | null>(null);
  if (!rngRef.current) rngRef.current = mulberry32(seed ^ 0x5bd1e995);

  const [balance, setBalance] = useState(START_BALANCE);
  const [betIndex, setBetIndex] = useState(1);
  const bet = BETS[betIndex];
  const [stats, setStats] = useState<SessionStats>(emptySession);
  const [last, setLast] = useState<Round | null>(null);
  const [grid, setGrid] = useState<Sym[][]>(() => gridFromStops(strips, [0, 5, 10, 15, 20]));
  const [spinningReels, setSpinningReels] = useState<boolean[]>([false, false, false, false, false]);
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(0);
  const [xray, setXray] = useState(false);
  const [refills, setRefills] = useState(0);
  const [ticker, setTicker] = useState(fakeTicker);
  const timer = useRef<number | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => setTicker(fakeTicker()), 3200);
    return () => {
      window.clearInterval(id);
      if (timer.current) window.clearInterval(timer.current);
    };
  }, []);

  const finish = useCallback((round: Round, b: number) => {
    setGrid(round.base.grid);
    setSpinningReels([false, false, false, false, false]);
    setStats((s) => applyRound(s, round, b));
    setBalance((x) => x + round.total);
    setLast(round);
    busyRef.current = false;
    setBusy(false);
  }, []);

  // [KODE INTI] Satu putaran berbayar: saldo dipotong taruhan, lalu playRound (spin dasar +
  // free spin) dari slot.ts menentukan hasil. Animasi hanya kosmetik; hasilnya sudah pasti di awal.
  const doSpin = useCallback(
    (turbo: boolean) => {
      if (busyRef.current || balance < bet) return false;
      busyRef.current = true;
      setBusy(true);
      const round = playRound(CONFIG_STANDARD, strips, bet, rngRef.current!);
      setBalance((x) => x - bet);
      setLast(null);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (turbo || reduce) {
        finish(round, bet);
        return true;
      }
      const start = performance.now();
      const stopAt = [320, 430, 540, 650, 760];
      setSpinningReels([true, true, true, true, true]);
      timer.current = window.setInterval(() => {
        const t = performance.now() - start;
        if (t >= stopAt[4]) {
          if (timer.current) window.clearInterval(timer.current);
          timer.current = null;
          finish(round, bet);
          return;
        }
        const spinning = stopAt.map((s) => t < s);
        setSpinningReels(spinning);
        setGrid((g) =>
          g.map((col, r) => (spinning[r] ? col.map(() => ALL_SYMS[Math.floor(Math.random() * ALL_SYMS.length)]) : round.base.grid[r])),
        );
      }, 70);
      return true;
    },
    [balance, bet, strips, finish],
  );

  const spin = useCallback(() => {
    setAuto(0);
    doSpin(false);
  }, [doSpin]);

  // Auto 100×: mode turbo, satu putaran tiap 140 ms, berhenti kalau saldo tidak cukup.
  useEffect(() => {
    if (auto <= 0 || busy) return;
    if (balance < bet) {
      setAuto(0);
      return;
    }
    const id = window.setTimeout(() => {
      if (doSpin(true)) setAuto((a) => a - 1);
    }, 140);
    return () => window.clearTimeout(id);
  }, [auto, busy, balance, bet, doSpin]);

  const toggleAuto = useCallback(() => setAuto((a) => (a > 0 ? 0 : AUTO_COUNT)), []);
  const xrayReady = stats.rounds >= XRAY_AFTER;
  const toggleXray = useCallback(() => {
    if (stats.rounds >= XRAY_AFTER) setXray((x) => !x);
  }, [stats.rounds]);
  const refill = useCallback(() => {
    setBalance((b) => b + START_BALANCE);
    setRefills((r) => r + 1);
  }, []);

  return {
    seed,
    strips,
    balance,
    bet,
    betIndex,
    setBetIndex: (i: number) => setBetIndex(Math.max(0, Math.min(BETS.length - 1, i))),
    stats,
    last,
    grid,
    spinningReels,
    busy,
    spin,
    auto,
    toggleAuto,
    xray,
    xrayReady,
    toggleXray,
    refills,
    refill,
    ticker,
  };
}
