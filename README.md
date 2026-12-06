# PeluangSTK

App edukasi materi **Peluang** (Statistik & Probabilitas PENS) yang membongkar cara kerja judi online. Rencana lengkap ada di `RENCANA.md`.

## Menjalankan

Butuh Node 22 (≥ 22.9) dan npm.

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

Opsional di `.env.local`: `HOST_PIN=123456` (PIN bandar tetap; kalau kosong server membuat PIN acak tiap start), `PORT=8787`, `PUBLIC_URL=https://...` (URL yang ditampilkan ke pemain kalau tidak memakai Funnel).

| Perintah | Fungsi |
|---|---|
| `npm run db:wait` | tunggu sampai database menerima koneksi (lapor progres, maks. 10 menit) |
| `npm run db:migrate` | buat/perbarui tabel di schema `peluang` (aman dijalankan berulang) |
| `npm run kelas` | build klien lalu jalankan server Mode Kelas di port 8787 |
| `npm run kelas:server` | jalankan server saja (pakai `dist/` yang sudah ada) |
| `npm run kelas:dev` | server dengan watch + Vite dev (port 5173) yang mem-proxy `/api` |
| `npm run test:db` | test integrasi ke database (membuat dan menghapus meja uji sendiri) |
| `npm run loadtest` | uji beban 40 pemain × 50 putaran ke server yang sedang jalan |
| `npm run kelas:cek` | cek pembukuan meja kelas yang aktif |
| `scripts/funnel.sh` | buka port 8787 ke internet lewat Tailscale Funnel |

## Mode Kelas

Mode presentasi live: kamu jadi **bandar** di laptop (`/bandar`, untuk proyektor), teman sekelas jadi **pemain** di HP (`/main`). Tanpa uang asli.

### Malam presentasi, dari nol

1. **Nyalakan Docker Desktop**, lalu Supabase self-hosted (`docker compose up -d` di folder Supabase-mu). Tunggu sampai sehat:
   ```bash
   npm run db:wait
   ```
2. **Siapkan tabel** (sekali saja per database, aman diulang):
   ```bash
   npm run db:migrate
   ```
3. **Jalankan server** (build klien + server di port 8787). Biarkan terminal ini terbuka; PIN bandar dan kode meja tercetak di sini:
   ```bash
   npm run kelas
   ```
4. **Buka ke internet** di terminal kedua. Tailscale harus sudah login dan Funnel aktif untuk tailnet-mu:
   ```bash
   scripts/funnel.sh
   ```
   Skrip mencetak URL `https://<nama-mesin>.<tailnet>.ts.net/main`.
5. **Buka layar bandar** di laptop: `http://localhost:8787/bandar`, masukkan PIN dari langkah 3, lalu tampilkan di proyektor (1280–1440 px).
6. **Bagikan URL `/main`** dan **kode meja** (huruf besar di layar bandar). Pemain mengisi kode + nama samaran.

Tanpa Funnel, HP di Wi-Fi yang sama bisa memakai URL `http://<IP-laptop>:8787/main` yang ditampilkan di layar bandar (Wi-Fi kampus sering memblokir ini; Funnel lebih andal).

### Alur di kelas

- Pemain memutar mesin "Petir Emas" (grid 5×3, 5 line, taruhan Rp1.000–10.000, Auto 100×). Semua hasil diacak di **server** (RNG `crypto`), HP hanya menampilkan.
- Bandar mengubah aturan live: mode mesin (standar ~96%, pancing lalu ketat, ketat ~85%), jumlah putaran pancing, bonus member baru, kontribusi jackpot, izin isi saldo, terima pemain baru, dan **Pengaturan rahasia** (pilih siapa yang boleh kena jackpot).
- Tombol **Bongkar ke semua HP** mengubah semua HP ke mode X-ray: ticker dan "RTP LIVE" dicoret, lalu kartu penjelasan memakai angka asli tiap pemain (RTP pribadi, LDW, near miss, putaran pancing, syarat turnover, utang isi saldo, setelan jackpot). Tekan lagi untuk mematikan.
- **Buka meja baru** menghapus meja lama beserta semua pemain dan putarannya (layar bandar menyebut jumlah pemain sebelum menghapus), lalu membuat kode baru. Aturan mesin dibawa, pengaturan rahasia dikosongkan.

### Arsitektur singkat

- Satu server Node (`server/`, Hono + `pg`, dijalankan dengan `tsx`) di satu port: API `/api/*`, live update lewat Server-Sent Events (`/api/stream`, `/api/host/stream`) dengan cadangan polling 2 detik, dan file `dist/` (SPA).
- HP tidak pernah bicara ke Supabase. Tiap putaran satu transaksi: kunci baris pemain (`FOR UPDATE`), cek saldo, hitung putaran, tambah pot jackpot, catat `spins`, perbarui agregat pemain dan meja. Maksimal 1 putaran per 250 ms per pemain.
- Tabel di schema `peluang`: `rooms`, `players`, `spins`, `topups`, `schema_migrations`. Uang dalam rupiah bulat (`bigint`).
- Pemain: kode meja + nama samaran (2–20 karakter, karakter HTML ditolak, unik per meja). Token acak disimpan di `localStorage`; server hanya menyimpan hash SHA-256-nya.
- Bandar: PIN (`HOST_PIN` atau acak 6 digit di konsol), token di cookie httpOnly. 5 kali PIN salah dari satu alamat dikunci 30 detik.
- Pembukuan: `Σ saldo pemain + laba bandar + pot jackpot = Σ (modal + bonus + isi saldo)`, dengan laba bandar = taruhan − kemenangan mesin − kontribusi pot. Dicek oleh `npm run loadtest`, `npm run test:db`, dan `npm run kelas:cek`.

### Kode inti Mode Kelas

`grep -rn "KODE INTI" src server`:

- `src/lib/slot.ts`: isi gulungan tiap mode (RTP 96,2% / 119,1% / 84,8%), `analyze()` (RTP eksak), `playRound()`.
- `server/game.ts`: RNG `crypto`, mode pancing (`pickMode`), peluang jackpot normal vs diatur (`jackpotChance`).
- `server/store.ts`: transaksi satu putaran (`spin`).
- `server/consistency.ts`: cek pembukuan meja.
- `src/kelas/PlayerApp.tsx`: putaran di HP (server yang mengacak, HP hanya menganimasikan).
- `src/kelas/Xray.tsx`: angka eksak tiap mode untuk kartu X-ray.
