#!/usr/bin/env bash
# Buka server Mode Kelas (port 8787) ke internet lewat Tailscale Funnel.
# Pakai: scripts/funnel.sh          (port lain: PORT=9000 scripts/funnel.sh)
# Tekan Ctrl+C untuk menutup Funnel.
set -u

PORT="${PORT:-8787}"
APP_BIN="/Applications/Tailscale.app/Contents/MacOS/Tailscale"

if command -v tailscale >/dev/null 2>&1; then
  TS="tailscale"
elif [ -x "$APP_BIN" ]; then
  TS="$APP_BIN"
else
  echo "Tailscale tidak ditemukan."
  echo "Pasang dari https://tailscale.com/download lalu login, kemudian jalankan skrip ini lagi."
  exit 1
fi

if ! "$TS" status >/dev/null 2>&1; then
  echo "Tailscale belum jalan atau belum login."
  echo "Buka aplikasi Tailscale (ikon di menu bar), pastikan statusnya Connected, lalu jalankan skrip ini lagi."
  exit 1
fi

if ! curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
  echo "Peringatan: server Mode Kelas belum menjawab di port ${PORT}."
  echo "Jalankan dulu di terminal lain: npm run kelas"
  echo
fi

DNS_NAME="$("$TS" status --json 2>/dev/null | sed -n 's/.*"DNSName": *"\([^"]*\)\.".*/\1/p' | head -n 1)"
if [ -n "$DNS_NAME" ]; then
  echo "URL untuk HP pemain:  https://${DNS_NAME}/main"
  echo "Layar bandar (laptop): http://localhost:${PORT}/bandar"
  echo
fi

echo "Menyalakan Funnel ke port ${PORT}... (Ctrl+C untuk berhenti)"
"$TS" funnel "$PORT"
STATUS=$?
if [ "$STATUS" -ne 0 ]; then
  echo
  echo "Funnel gagal (kode $STATUS). Penyebab yang paling sering:"
  echo "  1. Funnel belum diaktifkan untuk tailnet ini. Buka https://login.tailscale.com/admin/acls"
  echo "     dan izinkan atribut \"funnel\" untuk perangkat ini (Tailscale biasanya menampilkan tautan"
  echo "     persetujuannya di pesan error di atas; buka tautan itu lalu jalankan skrip ini lagi)."
  echo "  2. HTTPS certificates belum dinyalakan di DNS settings tailnet (admin console > DNS > HTTPS)."
  exit "$STATUS"
fi
