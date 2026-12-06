import { describe, expect, it } from 'vitest';
import { qrMatrix, qrPath } from './qr';

// Kebenaran isi QR diverifikasi saat pengembangan dengan pembaca QR CoreImage (macOS) untuk versi 1–10.
// Test ini menjaga struktur dasarnya: ukuran versi, pola penanda di tiga sudut, dan batas panjang.
describe('QR code', () => {
  const finderOk = (m: boolean[][], x0: number, y0: number) => {
    for (let dy = 0; dy < 7; dy++)
      for (let dx = 0; dx < 7; dx++) {
        const d = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        if (m[y0 + dy][x0 + dx] !== (d !== 2)) return false;
      }
    return true;
  };

  it('ukuran mengikuti panjang URL, dengan pola penanda di tiga sudut', () => {
    const m = qrMatrix('https://contoh-mesin.tailnet.ts.net/main?meja=7Q4K');
    expect(m.length % 4).toBe(1);
    expect(m.length).toBeGreaterThanOrEqual(25);
    const n = m.length;
    expect(finderOk(m, 0, 0)).toBe(true);
    expect(finderOk(m, n - 7, 0)).toBe(true);
    expect(finderOk(m, 0, n - 7)).toBe(true);
    expect(qrMatrix('A').length).toBe(21);
  });

  it('teks terlalu panjang ditolak, path SVG memakai zona tenang', () => {
    expect(() => qrMatrix('x'.repeat(400))).toThrow();
    const p = qrPath(qrMatrix('A'));
    expect(p.size).toBe(29);
    expect(p.d.startsWith('M4 4h1v1h-1z')).toBe(true);
  });
});
