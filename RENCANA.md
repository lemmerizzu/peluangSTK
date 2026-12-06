# PeluangSTK — rencana kerja

App edukasi materi **Peluang** (PENS, Statistik & Probabilitas) yang dibongkar lewat cara kerja judi online di Indonesia.

- Rancangan UI (menunggu approve sebelum coding): https://claude.ai/artifact/Jf1XVBQJQZkGV8yR7JYoC7
- Stack: React + Vite + TypeScript, KaTeX untuk rumus, Poppins.
- Hasil akhir dipublish sebagai artifact claude.ai. Harus responsif di HP 360px, panel 720px, dan proyektor (dipresentasikan).

## Tiga level (lonjakan kesulitan Level 3 harus terasa — untuk meme kurva kesulitan)

| Level | Materi PDF | Kasus judol | Interaksi |
|---|---|---|---|
| 1 · Kenali (hijau, santai) | Himpunan, operasi & Venn, ruang sampel (daftar/pohon/tabel), P(A) | Slot mini 3 gulungan, mitos "jam gacor" | Venn klik, susun ruang sampel, kuis |
| 2 · Hitung (biru) | Penggandaan, permutasi dalil 1–5, kombinasi | Togel 2D/3D/4D (×70/×400/×3000), tiket bolak-balik (dalil 4) | Kalkulator bertahap, lab togel, kuis |
| 3 · Bongkar (kasino gelap, notasi formal) | Kejadian bebas, bersyarat, + ekspektasi, Bayes, gambler's ruin, hukum bilangan besar, Poisson-binomial | Slot 5×3 realistis, mix parlay, akun baru "gacor", bias selamat FYP, pinjol | Simulator slot + X-ray, Monte Carlo 1.000 pemain, mode "Jadi Bandar", kuis numerik |

Level 2 & 3 terkunci sampai kuis level sebelumnya ≥ 70% (ada tombol buka-semua untuk presentasi).

## Simulasi judol "apa adanya" (permintaan user)

Tampilkan mekanisme yang membuat orang sulit lepas, lalu bongkar lewat tombol X-ray:
kalah yang menyamar jadi menang (LDW), near miss (scatter sengaja lebih banyak di gulungan 1–3), free spin, bonus new member + syarat turnover, mode akun baru (RTP longgar lalu diketatkan), ticker pemenang & "RTP live" palsu, autospin/turbo, isi saldo lagi & pinjol.
Tanpa uang asli; nama mesin/situs rekaan.

## Ralat PDF yang ditampilkan di app

- Slide 36: `0 ≥ P(A) ≤ 1` → `0 ≤ P(A) ≤ 1`
- Slide 31: permutasi siklis `(n−r)!` → `(n−1)!`
- Slide 33: "n₁ unsur dalam sel kedua" → sel pertama
- Slide 40: "3 dan 4 pada sebuah dadu = 1/36" → untuk satu dadu peluangnya 0 (saling lepas); 1/36 untuk dua dadu
- Slide 45: "bola biru" → bola putih
- Slide 37: peluang 1/2 untuk saham/inflasi mengandaikan hasil sama mungkin (miskonsepsi)

## Penanda kode inti

Bagian inti ditandai komentar `// [KODE INTI]` (grep: `grep -rn "KODE INTI" src`), dan didaftar di README.

## Sumber data kasus

- PPATK 2025: perputaran Rp286,84 T (2024: Rp359,81 T) — https://www.idntimes.com/business/finance/ppatk-transaksi-judi-online-2025-turun-20-persen-jadi-rp286-84-t-c1c2-01-dz73p-ck573m
- 2017–sem. I 2025: Rp976,8 T — https://www.detik.com/kalimantan/bisnis/d-8186201/dalam-8-tahun-perputaran-dana-judol-capai-rp-976-8-triliun
- 3,8 juta dari 8,8 juta pemain berutang (2024) — https://voi.id/en/news/481062
- 71% pemain berpenghasilan < Rp5 juta — https://economy.okezone.com/read/2025/05/16/320/3139371/71-pelaku-judi-online-masyarakat-berpenghasilan-di-bawah-rp5-juta
- 197.054 anak 11–19 th deposit Rp293 M — https://www.liputan6.com/news/read/6017925/ppatk
- PPATK: "judi online di RI itu penipuan" — https://finance.detik.com/berita-ekonomi-bisnis/d-8187945/ppatk-judi-online-di-ri-itu-penipuan
- LDW: Dixon dkk. 2010 — https://uwaterloo.ca/reasoning-decision-making-lab/sites/default/files/uploads/files/DixFugetal_10c.pdf
- Near miss & LDW review: Barton dkk. 2017 — https://pmc.ncbi.nlm.nih.gov/articles/PMC5663799/

## Status

- [x] Scaffold Vite/React/TS, `src/lib/math.ts`, `src/lib/rng.ts`, `src/lib/slot.ts` (RTP belum di-tuning)
- [ ] Approve rancangan UI
- [ ] Tuning RTP (~96% standar, >100% mode pancing, ~85% ketat) + test vitest
- [ ] Level 1, 2, 3 + kuis, tandai kode inti, README
- [ ] Build, cek responsif, publish artifact
