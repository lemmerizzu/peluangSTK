import { describe, expect, it } from 'vitest';
import { TICKET_PRICE, TOGEL, bolakBalik, distinctPermutations, expectedBack, multiplyRule, simulateTogel } from './logic';

describe('kaidah penggandaan', () => {
  it('4D = 10.000, PIN 6 digit = 1.000.000, plat sederhana = 6.760.000', () => {
    expect(multiplyRule([10, 10, 10, 10])).toBe(10000n);
    expect(multiplyRule([10, 10, 10, 10, 10, 10])).toBe(1000000n);
    expect(multiplyRule([10, 10, 10, 10, 26, 26])).toBe(6760000n);
  });
});

describe('nilai harapan togel', () => {
  it('E[balik] per tiket Rp10.000 = Rp7.000 / Rp4.000 / Rp3.000', () => {
    expect(expectedBack('2D')).toBeCloseTo(7000, 6);
    expect(expectedBack('3D')).toBeCloseTo(4000, 6);
    expect(expectedBack('4D')).toBeCloseTo(3000, 6);
  });
  it('banyak nomor = 10^digit', () => {
    for (const t of ['2D', '3D', '4D'] as const) expect(TOGEL[t].n).toBe(10 ** TOGEL[t].digits);
  });
});

describe('simulasi togel', () => {
  it('seed sama memberi hasil sama, seed beda umumnya beda', () => {
    expect(simulateTogel('2D', 10000, 42)).toEqual(simulateTogel('2D', 10000, 42));
    const hits = new Set([1, 2, 3, 4, 5, 6].map((s) => simulateTogel('2D', 10000, s).hits));
    expect(hits.size).toBeGreaterThan(1);
  });
  it('bayar dan balik dihitung dari harga tiket', () => {
    const r = simulateTogel('3D', 10000, 9);
    expect(r.paid).toBe(10000 * TICKET_PRICE);
    expect(r.back).toBe(r.hits * 400 * TICKET_PRICE);
  });
  it('2D: rasio balik mendekati 70% untuk banyak tiket', () => {
    const r = simulateTogel('2D', 400_000, 2024);
    // Harapan 4.000 tembus, σ ≈ 63; toleransi ±5σ.
    expect(Math.abs(r.hits - 4000)).toBeLessThan(320);
    expect(r.back / r.paid).toBeGreaterThan(0.64);
    expect(r.back / r.paid).toBeLessThan(0.76);
  });
});

describe('tiket bolak-balik (Dalil 4)', () => {
  it('1234/1123/1122/1112 menutup 24/12/6/4 nomor', () => {
    expect(bolakBalik('1234').k).toBe(24);
    expect(bolakBalik('1123').k).toBe(12);
    expect(bolakBalik('1122').k).toBe(6);
    expect(bolakBalik('1112').k).toBe(4);
  });
  it('biaya k kali taruhan, rasio balik tetap 30%', () => {
    for (const d of ['1234', '1123', '1122', '1112', '7777']) {
      const bb = bolakBalik(d);
      expect(bb.cost).toBe(bb.k * TICKET_PRICE);
      expect(bb.ratio).toBeCloseTo(0.3, 12);
    }
    expect(bolakBalik('1234').expectedBack).toBeCloseTo(72000, 6);
  });
  it('daftar susunan cocok dengan k dan unik', () => {
    const p = distinctPermutations('1122');
    expect(p).toEqual(['1122', '1212', '1221', '2112', '2121', '2211']);
    expect(distinctPermutations('1234')).toHaveLength(24);
    expect(bolakBalik('1123').parts).toEqual([2, 1, 1]);
  });
});
