# PeluangSTK

App edukasi materi **Peluang** (Statistik & Probabilitas PENS) yang membongkar cara kerja judi online. Rencana lengkap ada di `RENCANA.md`.

## Menjalankan

Butuh Node 22 (≥ 22.9) dan npm.

**Malam presentasi cukup satu perintah:**

```bash
npm start
```

Skrip ini mengerjakan semuanya berurutan dan melewati yang sudah beres: cek port 8787 (kalau server sudah jalan, ia hanya membuka layar bandar), nyalakan Docker Desktop, nyalakan Supabase lalu `db:wait` dan `db:migrate`, minta PIN bandar sekali kalau `HOST_PIN` belum ada atau bukan 6–12 angka di `.env.local` (ketikan tidak tampil), sambungkan Tailscale, build, buka Funnel lalu nyalakan server (jadi URL pemain dan QR langsung benar), dan membuka `http://localhost:8787/bandar` di browser. Kalau Tailscale belum login atau belum Connected, skrip bilang apa yang harus diklik; server tetap jalan dan pemain masuk lewat Wi-Fi yang sama. Biarkan terminalnya terbuka (log server tampil di sana); **Ctrl+C** mematikan server dan Funnel sekaligus.

Opsi: `npm start -- --no-funnel`, `--no-open`, `--no-docker` (lewati Docker + Supabase). Port lain: `PORT=9000 npm start` (Funnel hanya untuk 8787). Folder Supabase default `~/supabase/docker`, ganti dengan `SUPABASE_DIR=...`. Ganti PIN bandar kapan saja dengan `npm run pin` (6–12 angka; layar bandar hanya menerima angka).

### Langkah manual

```bash
npm install
npm run dev        # app belajar (Level 1–3) di http://localhost:5173
npm test           # test unit (RTP mesin slot, logika Mode Kelas)
npm run build      # cek tipe (klien + server) lalu build ke dist/
```

Mode Kelas butuh database. Isi `.env.local` di root repo (tidak ikut git) dengan koneksi Postgres Supabase:

```
PGHOST=127.0.0.1
PGPORT=5433
PGUSER=postgres
PGPASSWORD=...
PGDATABASE=postgres
```

Opsional di `.env.local`: `HOST_PIN=123456` (PIN bandar tetap, 6–12 angka karena layar bandar hanya menerima angka; server memberi peringatan kalau bukan; kalau kosong server membuat PIN acak tiap start), `PORT=8787`, `PUBLIC_URL=https://...` (URL yang ditampilkan ke pemain kalau tidak memakai Funnel).

**Untuk malam presentasi, pasang `HOST_PIN` di `.env.local`.** Sesi bandar disimpan di memori server, jadi hilang tiap server di-restart; dengan `HOST_PIN` kamu cukup mengetik PIN yang sama lagi. PIN dari `HOST_PIN` sengaja tidak dicetak ke terminal (terminal bisa ikut tampil di proyektor).

| Perintah | Fungsi |
|---|---|
| `npm start` | malam presentasi dalam satu perintah (lihat di atas) |
| `npm run pin` | pasang atau ganti `HOST_PIN` (6–12 angka) di `.env.local` (diketik dua kali, tidak tampil) |
| `npm run db:wait` | tunggu sampai database menerima koneksi (lapor progres, maks. 10 menit) |
| `npm run db:migrate` | buat/perbarui tabel di schema `peluang` (aman dijalankan berulang) |
| `npm run kelas` | build klien lalu jalankan server Mode Kelas di port 8787 |
| `npm run kelas:server` | jalankan server saja (pakai `dist/` yang sudah ada) |
| `npm run kelas:dev` | server dengan watch + Vite dev (port 5173, ganti dengan `VITE_PORT`) yang mem-proxy `/api` ke `PORT` server (default 8787) |
| `npm run test:db` | test integrasi ke database (membuat dan menghapus meja uji sendiri) |
| `npm run loadtest` | uji beban 40 pemain × 50 putaran ke server yang sedang jalan |
| `npm run kelas:cek` | cek pembukuan meja kelas yang aktif |
| `scripts/funnel.sh` | buka port 8787 ke internet lewat Tailscale Funnel |

## Mode Kelas

Mode presentasi live: kamu jadi **bandar** di laptop (`/bandar`, untuk proyektor), teman sekelas jadi **pemain** di HP (`/main`). Tanpa uang asli.

### Malam presentasi, dari nol

Cara cepat: `npm start` (lihat Menjalankan) mengerjakan langkah 1–5 di bawah sekaligus. Langkah manualnya:

1. **Nyalakan Docker Desktop**, lalu Supabase self-hosted (`docker compose up -d` di folder Supabase-mu). Tunggu sampai sehat:
   ```bash
   npm run db:wait
   ```
2. **Siapkan tabel** (sekali saja per database, aman diulang):
   ```bash
   npm run db:migrate
   ```
3. **Jalankan server** (build klien + server di port 8787). Biarkan terminal ini terbuka; kode meja tercetak di sini, begitu juga PIN acak kalau kamu tidak memasang `HOST_PIN`:
   ```bash
   npm run kelas
   ```
4. **Buka ke internet** di terminal kedua. Tailscale harus sudah login dan Funnel aktif untuk tailnet-mu:
   ```bash
   scripts/funnel.sh
   ```
   Skrip mencetak URL `https://<nama-mesin>.<tailnet>.ts.net/main`. URL join dan QR di layar bandar berganti ke URL Funnel dalam ±30 detik setelah skrip jalan (langsung saat server start kalau Funnel sudah nyala).
5. **Buka layar bandar** di laptop: `http://localhost:8787/bandar`, masukkan PIN (dari `HOST_PIN` atau dari langkah 3), lalu tampilkan di proyektor (1280–1440 px). Buka lewat `localhost`, bukan lewat URL Funnel: login dari laptop sendiri tidak ikut jeda global PIN (lihat Arsitektur).
6. **Bagikan URL join** yang tampil di layar bandar (sudah membawa `?meja=KODE`, jadi pemain tinggal mengisi nama samaran), atau minta pemain memindai **QR code** di pojok kiri atas. Klik QR untuk memperbesarnya ke layar penuh.

Tanpa Funnel, HP di Wi-Fi yang sama bisa memakai URL `http://<IP-laptop>:8787/main` yang ditampilkan di layar bandar (Wi-Fi kampus sering memblokir ini; Funnel lebih andal).

### Alur di kelas

- Pemain memutar mesin "Petir Emas" (grid 5×3, 5 line, taruhan Rp1.000–100.000, Auto 100×). Semua hasil diacak di **server** (RNG `crypto`), HP hanya menampilkan.
- Bandar mengubah aturan live: mode mesin (standar ~96%, pancing lalu ketat, ketat ~85%), jumlah putaran pancing, bonus member baru, kontribusi jackpot, izin isi saldo, terima pemain baru, dan **Pengaturan rahasia** (pilih siapa yang boleh kena jackpot).
- Tombol **Bongkar ke semua HP** mengubah semua HP ke mode X-ray: ticker dan "RTP LIVE" dicoret, lalu kartu penjelasan memakai angka asli tiap pemain (RTP pribadi, LDW, near miss, putaran pancing, syarat turnover, utang isi saldo, setelan jackpot). Tekan lagi untuk mematikan.
- **Buka meja baru** menghapus meja lama beserta semua pemain dan putarannya (layar bandar menyebut jumlah pemain sebelum menghapus), lalu membuat kode baru. Aturan mesin dibawa, pengaturan rahasia dikosongkan.
- **Keluarkan pemain** (ikon di ujung baris tabel pemain, dengan konfirmasi): baris pemain, putaran, dan isi saldonya dihapus, dan HP-nya kembali ke layar masuk. Laba bandar dari pemain itu tetap tercatat (agregat meja tidak diubah); saldo yang masih dia pegang dianggap keluar dari meja bersamanya, seperti tarik saldo. Jejaknya disimpan di kolom `removed_*` supaya pembukuan tetap cocok.
- **Laba bandar minus di awal itu normal.** Mode pancing memberi RTP ±119% untuk 30 putaran pertama tiap pemain, jadi grafik laba turun dulu. Setelah itu mesin ketat (±85%) menarik semuanya kembali; grafik biasanya berbalik setelah sekitar 70 putaran per pemain. Ini bagian dari cerita, bukan bug.
- Kalau koneksi live putus, HP dan layar bandar menampilkan "Koneksi terputus, mencoba lagi…" dan memakai polling 2 detik sampai tersambung lagi.

### Arsitektur singkat

- Satu server Node (`server/`, Hono + `pg`, dijalankan dengan `tsx`) di satu port: API `/api/*`, live update lewat Server-Sent Events (`/api/stream`, `/api/host/stream`) dengan cadangan polling 2 detik, dan file `dist/` (SPA).
- HP tidak pernah bicara ke Supabase. Tiap putaran satu transaksi: kunci baris meja lalu baris pemain, cek saldo, hitung putaran, tambah pot jackpot, catat `spins`, perbarui agregat pemain dan meja. Maksimal 1 putaran per 250 ms per pemain (dicek di bawah kunci pemain); HP menjaga jarak ≥ 260 ms antar-putaran dan mengulang kalau tetap kena batas.
- Urutan kunci sama di semua transaksi (meja dulu, lalu pemain; baris pemain `FOR NO KEY UPDATE`), jadi putaran, isi saldo, tarik saldo, atur pemenang, keluarkan pemain, dan reset meja tidak bisa saling deadlock.
- Tabel di schema `peluang`: `rooms`, `players`, `spins`, `topups`, `schema_migrations`. Uang dalam rupiah bulat (`bigint`).
- Pemain: kode meja + nama samaran (2–20 karakter, karakter HTML ditolak, unik per meja). Token acak disimpan di `localStorage`; server hanya menyimpan hash SHA-256-nya.
- Bandar: PIN (`HOST_PIN` atau acak 6 digit di konsol), dibandingkan lewat SHA-256 + `timingSafeEqual`; token sesi di cookie httpOnly (maks 20 sesi, 12 jam).
- Batas laju: alamat klien diambil dari socket; `X-Forwarded-For` hanya dipercaya kalau socket-nya loopback (Funnel diteruskan tailscaled dari 127.0.0.1), dan yang dipakai entri terakhir. PIN: 5 salah dari satu alamat → kunci 30 s, berlipat dua tiap terulang (maks 15 menit); 20 salah per menit dari semua alamat → semua login jarak jauh dijeda bertahap. Login langsung dari laptop (`localhost`, tanpa XFF) tidak ikut jeda global. `/api/join`: maks 60 percobaan per menit per alamat (longgar karena satu kelas bisa keluar lewat satu NAT kampus), kapasitas 200 pemain per meja dihitung di bawah kunci meja.
- Pembukuan: `Σ saldo pemain + saldo yang dibawa pemain yang dikeluarkan + laba bandar + pot jackpot = Σ (modal + bonus + isi saldo)` (termasuk pemain yang dikeluarkan), dengan laba bandar = taruhan − kemenangan mesin − kontribusi pot. Dicek oleh `npm run loadtest`, `npm run test:db`, dan `npm run kelas:cek`.

### Kode inti Mode Kelas

`grep -rn "KODE INTI" src server`:

- `src/lib/slot.ts`: isi gulungan tiap mode (RTP 96,2% / 119,1% / 84,8%), `analyze()` (RTP eksak), `playRound()`.
- `server/game.ts`: RNG `crypto`, mode pancing (`pickMode`), peluang jackpot normal vs diatur (`jackpotChance`).
- `server/store.ts`: transaksi satu putaran (`spin`).
- `server/consistency.ts`: cek pembukuan meja.
- `server/limits.ts`: alamat klien tepercaya dan kunci PIN bandar.
- `src/kelas/PlayerApp.tsx`: putaran di HP (server yang mengacak, HP hanya menganimasikan).
- `src/kelas/Xray.tsx`: angka eksak tiap mode untuk kartu X-ray.
