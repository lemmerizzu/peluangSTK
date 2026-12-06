import { useEffect, useRef, useState } from 'react';
import type { SlotConfig } from '../../../lib/slot';
import { randomSeed } from '../../../lib/rng';
import { runCrowd, type CrowdParams, type CrowdSummary, type RunHandle } from './crowd';

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

export const CROWD_DEFAULT: Omit<CrowdParams, 'seed'> = { players: 1000, capital: 100_000, bet: 2000, maxRounds: 1000 };

export interface CrowdRunner {
  result: CrowdSummary | null;
  running: boolean;
  progress: number;
  /** konfigurasi mesin yang dipakai untuk result */
  cfg: SlotConfig | null;
  run: (cfg: SlotConfig) => void;
}

/** Menjalankan Monte Carlo 1.000 pemain tanpa membekukan UI (dipotong per irisan waktu). */
export function useCrowdRunner(): CrowdRunner {
  const [result, setResult] = useState<CrowdSummary | null>(null);
  const [cfg, setCfg] = useState<SlotConfig | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const handle = useRef<RunHandle | null>(null);

  useEffect(
    () => () => {
      if (handle.current) handle.current.cancelled = true;
    },
    [],
  );

  const run = (c: SlotConfig) => {
    if (handle.current) handle.current.cancelled = true;
    const h: RunHandle = { cancelled: false };
    handle.current = h;
    setRunning(true);
    setProgress(0);
    runCrowd(c, { ...CROWD_DEFAULT, seed: randomSeed() }, (p) => !h.cancelled && setProgress(p), h).then((s) => {
      if (h.cancelled || !s) return;
      setResult(s);
      setCfg(c);
      setRunning(false);
      handle.current = null;
    });
  };

  return { result, running, progress, cfg, run };
}
