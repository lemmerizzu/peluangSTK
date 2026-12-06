// Kemajuan kuis dan kunci level, disimpan di localStorage `peluangstk.progress`.
//
// API publik (dipakai Beranda, Level 1–2, dan boleh dipakai Level 3):
//   isUnlocked(level)        -> boolean. Level 1 selalu terbuka.
//   recordQuiz(level, score) -> simpan skor kuis (pecahan 0–1, mis. 4/5 = 0.8). Skor terbaik yang disimpan.
//   unlockAll()              -> buka semua level (tombol presentasi di beranda).
//   bestScore(level)         -> skor terbaik (0–1) atau undefined kalau belum pernah kuis.
//   resetProgress()          -> hapus semua skor dan kunci lagi.
//   useProgress()            -> hook React: snapshot kemajuan, render ulang tiap kali berubah.
//   hasPassed(p, level), curvePosition(p) -> dipakai beranda (posisi kurva dari kuis yang sudah lulus).

import { useSyncExternalStore } from 'react';

export type Level = 1 | 2 | 3;

export const STORAGE_KEY = 'peluangstk.progress';
/** Ambang lulus kuis untuk membuka level berikutnya. */
export const PASS_SCORE = 0.7;

export interface Progress {
  /** Skor kuis terbaik per level, pecahan 0–1. */
  quiz: Partial<Record<Level, number>>;
  /** True setelah tombol "Buka semua level (presentasi)". */
  all: boolean;
}

/** Penyimpanan minimal (localStorage atau tiruan di test). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const EMPTY: Progress = { quiz: {}, all: false };

function defaultStore(): KeyValueStore | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    // Safari mode privat / iframe bersandbox bisa melempar saat localStorage diakses.
    return undefined;
  }
}

let store: KeyValueStore | undefined = defaultStore();
// Cadangan di memori kalau localStorage tidak bisa dipakai, supaya kunci tetap jalan selama sesi.
let memory: Progress = EMPTY;
let cache: Progress | null = null;
const listeners = new Set<() => void>();

/** Untuk test: pakai penyimpanan lain. */
export function setStore(next: KeyValueStore | undefined): void {
  store = next;
  memory = EMPTY;
  cache = null;
}

/** Ubah skor apa pun jadi pecahan 0–1. Menerima juga persen (80 = 0,8) sebagai jaring pengaman. */
export function normalizeScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  const s = score > 1 ? score / 100 : score;
  return Math.min(1, Math.max(0, s));
}

function sanitize(raw: unknown): Progress {
  if (!raw || typeof raw !== 'object') return EMPTY;
  const r = raw as { quiz?: unknown; all?: unknown };
  const quiz: Progress['quiz'] = {};
  if (r.quiz && typeof r.quiz === 'object') {
    for (const lv of [1, 2, 3] as const) {
      const v = (r.quiz as Record<string, unknown>)[lv];
      if (typeof v === 'number' && Number.isFinite(v)) quiz[lv] = normalizeScore(v);
    }
  }
  return { quiz, all: r.all === true };
}

export function getProgress(): Progress {
  if (cache) return cache;
  if (!store) return (cache = memory);
  try {
    const text = store.getItem(STORAGE_KEY);
    cache = text ? sanitize(JSON.parse(text)) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function save(next: Progress): void {
  cache = next;
  memory = next;
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Kuota penuh / diblokir: tetap jalan dari memori.
  }
  listeners.forEach((fn) => fn());
}

// [KODE INTI] Aturan kunci: Level 2 butuh kuis 1 ≥ 70%, Level 3 butuh kuis 2 ≥ 70%.
export function isUnlockedIn(p: Progress, level: number): boolean {
  if (level <= 1) return true;
  if (p.all) return true;
  const prev = p.quiz[(level - 1) as Level];
  return prev !== undefined && prev >= PASS_SCORE - 1e-9;
}

/** True kalau kuis level ini sudah lulus (skor terbaik ≥ 70%). Mode presentasi tidak dihitung. */
export function hasPassed(p: Progress, level: Level): boolean {
  const s = p.quiz[level];
  return s !== undefined && s >= PASS_SCORE - 1e-9;
}

/**
 * Posisi di kurva kesulitan beranda: level berikutnya setelah kuis terakhir yang LULUS.
 * Sengaja tidak memakai status terbuka, supaya "Buka semua level (presentasi)" tidak memindahkan titik ke Level 3.
 */
export function curvePosition(p: Progress): Level {
  if (hasPassed(p, 1) && hasPassed(p, 2)) return 3;
  if (hasPassed(p, 1)) return 2;
  return 1;
}

/** Kalimat konfirmasi yang menyebut persis apa yang dihapus oleh resetProgress(). */
export function resetSummary(p: Progress): string {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const scores = ([1, 2, 3] as const)
    .filter((lv) => p.quiz[lv] !== undefined)
    .map((lv) => `Level ${lv} (${pct(p.quiz[lv] as number)})`);
  const parts: string[] = [];
  if (scores.length) parts.push(`skor kuis ${scores.join(', ')}`);
  if (p.all) parts.push('mode presentasi');
  const what = parts.length ? parts.join(' dan ') : 'kemajuanmu';
  return `Ini menghapus ${what} dari browser ini. Level 2 dan 3 terkunci lagi.`;
}

export function isUnlocked(level: number): boolean {
  return isUnlockedIn(getProgress(), level);
}

export function bestScore(level: Level): number | undefined {
  return getProgress().quiz[level];
}

export function recordQuiz(level: number, score: number): void {
  if (level !== 1 && level !== 2 && level !== 3) return;
  const p = getProgress();
  const s = normalizeScore(score);
  const prev = p.quiz[level];
  if (prev !== undefined && prev >= s) return;
  save({ ...p, quiz: { ...p.quiz, [level]: s } });
}

export function unlockAll(): void {
  const p = getProgress();
  if (p.all) return;
  save({ ...p, all: true });
}

export function resetProgress(): void {
  cache = null;
  memory = EMPTY;
  try {
    store?.removeItem(STORAGE_KEY);
  } catch {
    // abaikan
  }
  cache = EMPTY;
  listeners.forEach((fn) => fn());
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  // Tab lain yang mengubah kemajuan ikut terbaca.
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      cache = null;
      fn();
    }
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, getProgress);
}
