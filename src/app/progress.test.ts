import { beforeEach, describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  bestScore,
  curvePosition,
  getProgress,
  isUnlocked,
  normalizeScore,
  recordQuiz,
  resetProgress,
  resetSummary,
  setStore,
  subscribe,
  unlockAll,
  type KeyValueStore,
} from './progress';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

let store: ReturnType<typeof memoryStore>;

beforeEach(() => {
  store = memoryStore();
  setStore(store);
});

describe('kunci level', () => {
  it('awal: hanya Level 1 terbuka', () => {
    expect(isUnlocked(1)).toBe(true);
    expect(isUnlocked(2)).toBe(false);
    expect(isUnlocked(3)).toBe(false);
  });

  it('kuis 1 di bawah 70% tidak membuka Level 2', () => {
    recordQuiz(1, 3 / 5);
    expect(isUnlocked(2)).toBe(false);
  });

  it('kuis 1 tepat 70% membuka Level 2, tapi belum Level 3', () => {
    recordQuiz(1, 0.7);
    expect(isUnlocked(2)).toBe(true);
    expect(isUnlocked(3)).toBe(false);
  });

  it('4 dari 5 (80%) di kuis 2 membuka Level 3', () => {
    recordQuiz(1, 1);
    recordQuiz(2, 4 / 5);
    expect(isUnlocked(3)).toBe(true);
  });

  it('kuis 2 lulus tanpa kuis 1 tetap membuka Level 3 (syaratnya hanya kuis sebelumnya)', () => {
    recordQuiz(2, 1);
    expect(isUnlocked(3)).toBe(true);
    expect(isUnlocked(2)).toBe(false);
  });

  it('unlockAll membuka semua level', () => {
    unlockAll();
    expect(isUnlocked(2)).toBe(true);
    expect(isUnlocked(3)).toBe(true);
  });
});

describe('skor', () => {
  it('menyimpan skor terbaik, bukan yang terakhir', () => {
    recordQuiz(1, 0.8);
    recordQuiz(1, 0.4);
    expect(bestScore(1)).toBe(0.8);
    recordQuiz(1, 1);
    expect(bestScore(1)).toBe(1);
  });

  it('persen (80) dinormalisasi jadi 0,8', () => {
    expect(normalizeScore(80)).toBe(0.8);
    expect(normalizeScore(-1)).toBe(0);
    expect(normalizeScore(Number.NaN)).toBe(0);
    recordQuiz(1, 80);
    expect(isUnlocked(2)).toBe(true);
  });

  it('level tidak dikenal diabaikan', () => {
    recordQuiz(7, 1);
    expect(getProgress().quiz).toEqual({});
  });
});

describe('penyimpanan', () => {
  it('menulis ke kunci peluangstk.progress', () => {
    recordQuiz(1, 0.8);
    expect(JSON.parse(store.data[STORAGE_KEY])).toEqual({ quiz: { 1: 0.8 }, all: false });
  });

  it('membaca data lama dari penyimpanan', () => {
    setStore(memoryStore({ [STORAGE_KEY]: JSON.stringify({ quiz: { 1: 0.9, 2: 0.6 }, all: false }) }));
    expect(isUnlocked(2)).toBe(true);
    expect(isUnlocked(3)).toBe(false);
  });

  it('data rusak tidak membuat app gagal', () => {
    setStore(memoryStore({ [STORAGE_KEY]: '{bukan json' }));
    expect(isUnlocked(2)).toBe(false);
    setStore(memoryStore({ [STORAGE_KEY]: JSON.stringify({ quiz: { 1: 'lulus' }, all: 'ya' }) }));
    expect(isUnlocked(2)).toBe(false);
  });

  it('tanpa localStorage tetap jalan dari memori', () => {
    setStore(undefined);
    recordQuiz(1, 1);
    expect(isUnlocked(2)).toBe(true);
  });

  it('resetProgress mengunci lagi', () => {
    unlockAll();
    recordQuiz(1, 1);
    resetProgress();
    expect(isUnlocked(2)).toBe(false);
    expect(store.data[STORAGE_KEY]).toBeUndefined();
  });

  it('subscribe memberi tahu tiap perubahan', () => {
    let calls = 0;
    const off = subscribe(() => calls++);
    recordQuiz(1, 0.8);
    unlockAll();
    off();
    recordQuiz(2, 1);
    expect(calls).toBe(2);
  });
});

describe('posisi kurva beranda', () => {
  it('awal di Level 1', () => {
    expect(curvePosition(getProgress())).toBe(1);
  });
  it('mode presentasi tidak memindahkan posisi', () => {
    unlockAll();
    expect(curvePosition(getProgress())).toBe(1);
  });
  it('kuis 1 lulus: posisi Level 2; kuis 1 gagal: tetap Level 1', () => {
    recordQuiz(1, 0.6);
    expect(curvePosition(getProgress())).toBe(1);
    recordQuiz(1, 0.8);
    expect(curvePosition(getProgress())).toBe(2);
  });
  it('kuis 1 dan 2 lulus: posisi Level 3', () => {
    recordQuiz(1, 1);
    recordQuiz(2, 0.7);
    expect(curvePosition(getProgress())).toBe(3);
  });
  it('kuis 2 lulus tanpa kuis 1: posisi tetap Level 1', () => {
    recordQuiz(2, 1);
    expect(curvePosition(getProgress())).toBe(1);
  });
});

describe('konfirmasi hapus', () => {
  it('menyebut skor dan mode presentasi yang dihapus', () => {
    recordQuiz(1, 0.8);
    recordQuiz(2, 0.6);
    unlockAll();
    expect(resetSummary(getProgress())).toBe(
      'Ini menghapus skor kuis Level 1 (80%), Level 2 (60%) dan mode presentasi dari browser ini. Level 2 dan 3 terkunci lagi.',
    );
  });
  it('hanya mode presentasi', () => {
    unlockAll();
    expect(resetSummary(getProgress())).toBe('Ini menghapus mode presentasi dari browser ini. Level 2 dan 3 terkunci lagi.');
  });
});
