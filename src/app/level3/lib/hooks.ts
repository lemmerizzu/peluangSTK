import { useEffect, useRef, useState } from 'react';
import { CONFIG_BAIT, CONFIG_STANDARD, type SlotConfig } from '../../../lib/slot';
import { randomSeed } from '../../../lib/rng';
import { empirical } from './bayesSim';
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
    runCrowd(c, { ...CROWD_DEFAULT, seed: randomSeed() }, (p) => !h.cancelled && setProgress(p), h)
      .then((s) => {
        if (h.cancelled || !s) return;
        setResult(s);
        setCfg(c);
      })
      .catch((err: unknown) => {
        console.error('Simulasi 1.000 pemain gagal', err);
      })
      .finally(() => {
        // `running` tidak boleh macet, juga kalau simulasi melempar error.
        if (handle.current !== h) return;
        setRunning(false);
        handle.current = null;
      });
  };

  return { result, running, progress, cfg, run };
}

export interface Empirical {
  bait: number;
  normal: number;
}
export const EMPIRICAL_SESSIONS = 2000;

/**
 * Cek likelihood di mesin app ini (2.000 sesi per mesin). Baru dijalankan saat `active`
 * pertama kali true (tab Bayes dibuka), dipotong per irisan waktu, dan hasilnya disimpan di
 * pemanggil (Level3) sehingga tidak diulang saat tab berganti atau tata letak berubah.
 */
export function useEmpirical(active: boolean): Empirical | null {
  const [emp, setEmp] = useState<Empirical | null>(null);
  const handle = useRef<RunHandle | null>(null);

  useEffect(
    () => () => {
      // Lepas komponen (atau simulasi lepas di StrictMode): batalkan dan izinkan mulai ulang.
      if (handle.current) handle.current.cancelled = true;
      handle.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!active || emp || handle.current) return;
    const h: RunHandle = { cancelled: false };
    handle.current = h;
    (async () => {
      const bait = await empirical(CONFIG_BAIT, EMPIRICAL_SESSIONS, 101, h);
      if (bait === null) return;
      const normal = await empirical(CONFIG_STANDARD, EMPIRICAL_SESSIONS, 202, h);
      if (normal === null) return;
      setEmp({ bait, normal });
    })()
      .catch((err: unknown) => console.error('Cek likelihood gagal', err))
      .finally(() => {
        if (handle.current === h) handle.current = null;
      });
  }, [active, emp]);

  return emp;
}
