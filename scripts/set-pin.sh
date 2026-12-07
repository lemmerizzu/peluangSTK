#!/usr/bin/env bash
# Pasang atau ganti PIN bandar (HOST_PIN, 6–12 angka) di .env.local.
# Pakai: npm run pin                     (selalu tanya PIN baru)
#        scripts/set-pin.sh --if-missing (hanya tanya kalau HOST_PIN belum ada atau bukan 6–12 angka)
#        --from-start                    (dipanggil npm start: pesan disesuaikan, server belum jalan)
# ENV_FILE=/path/ke/file mengganti target (default .env.local di root repo).
# PIN tidak pernah dicetak dan tidak pernah dioper sebagai argumen proses.
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.local}"
IF_MISSING=0
FROM_START=0

for arg in "$@"; do
  case "$arg" in
    --if-missing) IF_MISSING=1 ;;
    --from-start) FROM_START=1 ;;
    -h|--help)
      sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Opsi tidak dikenal: $arg (pakai --if-missing, --from-start atau --help)" >&2
      exit 2
      ;;
  esac
done

NAME="$(basename "$ENV_FILE")"
PIN_LINE_RE='^[[:space:]]*(export[[:space:]]+)?HOST_PIN[[:space:]]*='
# Nilai yang diterima layar bandar: 6–12 angka, boleh dikutip, boleh diikuti komentar.
PIN_OK_RE="^[[:space:]]*(export[[:space:]]+)?HOST_PIN[[:space:]]*=[[:space:]]*('[0-9]{6,12}'|\"[0-9]{6,12}\"|[0-9]{6,12})[[:space:]]*(#.*)?$"

PIN_EMPTY_RE="^[[:space:]]*(export[[:space:]]+)?HOST_PIN[[:space:]]*=[[:space:]]*(''|\"\")?[[:space:]]*(#.*)?$"

# Status HOST_PIN di file: none | ok | bad. Baris terakhir yang menang (sama dengan Node).
# Nilainya hanya dicocokkan di dalam bash, tidak pernah tercetak.
pin_status() {
  [ -f "$ENV_FILE" ] && [ -r "$ENV_FILE" ] || { echo none; return; }
  local line last="" found=0
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ "$line" =~ $PIN_LINE_RE ]]; then
      last="$line"
      found=1
    fi
  done < "$ENV_FILE"
  if [ "$found" -eq 0 ]; then echo none; return; fi
  # Baris "HOST_PIN=" kosong dianggap belum ada (server membuat PIN acak).
  if [[ "$last" =~ $PIN_EMPTY_RE ]]; then echo none; return; fi
  if [[ "$last" =~ $PIN_OK_RE ]]; then echo ok; else echo bad; fi
}

STATUS="$(pin_status)"

if [ "$IF_MISSING" -eq 1 ] && [ "$STATUS" = ok ]; then
  echo "PIN bandar: sudah ada di $NAME, dipakai."
  exit 0
fi

if [ ! -t 0 ]; then
  if [ "$IF_MISSING" -eq 0 ]; then
    echo "PIN bandar: butuh terminal untuk mengetik PIN; tidak ada yang diubah."
    exit 1
  fi
  if [ "$STATUS" = bad ]; then
    echo "PIN bandar di $NAME bukan 6–12 angka dan tidak ada terminal untuk menggantinya. Jalankan: npm run pin"
  else
    echo "PIN bandar: belum diisi dan tidak ada terminal untuk mengetiknya; server akan membuat PIN acak (tercetak saat start)."
  fi
  exit 0
fi

# Cek izin file sebelum minta PIN, supaya tidak mengetik sia-sia.
DIR="$(dirname "$ENV_FILE")"
TARGET="$ENV_FILE"
if [ -L "$ENV_FILE" ]; then
  # Symlink: yang diganti file tujuannya, tautannya dibiarkan.
  TARGET="$(/usr/bin/readlink -f "$ENV_FILE" 2>/dev/null)"
  if [ -z "$TARGET" ]; then
    echo "PIN bandar: $NAME adalah tautan yang tujuannya tidak bisa dibaca; tidak ada yang diubah."
    exit 1
  fi
  DIR="$(dirname "$TARGET")"
fi
if [ -e "$TARGET" ]; then
  if [ ! -f "$TARGET" ] || [ ! -r "$TARGET" ] || [ ! -w "$TARGET" ]; then
    echo "PIN bandar: $NAME tidak bisa dibaca/ditulis (cek izin file); tidak ada yang diubah."
    exit 1
  fi
fi
if [ ! -d "$DIR" ] || [ ! -w "$DIR" ]; then
  echo "PIN bandar: folder $DIR tidak bisa ditulis; tidak ada yang diubah."
  exit 1
fi

if [ "$STATUS" = bad ]; then
  echo "PIN bandar di $NAME bukan 6–12 angka, jadi layar bandar tidak bisa menerimanya. Pasang yang baru sekarang."
elif [ "$IF_MISSING" -eq 1 ]; then
  echo "PIN bandar belum ada. Pasang sekarang supaya PIN tetap sama walau server di-restart."
fi
echo "PIN 6–12 angka. Ketikan tidak tampil di layar."

valid_pin() {
  [[ "$1" =~ ^[0-9]{6,12}$ ]]
}

TMP=""
abort() {
  stty echo 2>/dev/null
  [ -n "$TMP" ] && rm -f "$TMP"
  echo
  echo "PIN bandar: dibatalkan, tidak ada yang diubah."
  exit "$1"
}
# Ctrl+C / terminal ditutup di tengah ketikan: kembalikan echo terminal dan buang file sementara.
trap 'abort 130' INT
trap 'abort 143' TERM
trap 'abort 129' HUP

PIN=""
tries=0
while :; do
  tries=$((tries + 1))
  if [ "$tries" -gt 3 ]; then
    if [ "$FROM_START" -eq 1 ]; then
      echo "PIN bandar: tiga kali gagal, tidak ada yang diubah. Jalankan npm run pin, lalu npm start lagi."
    else
      echo "PIN bandar: tiga kali gagal, tidak ada yang diubah. Coba lagi dengan: npm run pin"
    fi
    exit 1
  fi
  printf 'PIN baru   : '
  IFS= read -rs p1 || { echo; echo "PIN bandar: dibatalkan, tidak ada yang diubah."; exit 1; }
  echo
  if ! valid_pin "$p1"; then
    echo "  PIN harus 6–12 angka (0–9 saja). Ulangi."
    continue
  fi
  printf 'Ulangi PIN : '
  IFS= read -rs p2 || { echo; echo "PIN bandar: dibatalkan, tidak ada yang diubah."; exit 1; }
  echo
  if [ "$p1" != "$p2" ]; then
    echo "  Dua ketikan tidak sama. Ulangi."
    continue
  fi
  PIN="$p1"
  break
done
unset p1 p2

fail() {
  [ -n "$TMP" ] && rm -f "$TMP"
  TMP=""
  echo "PIN bandar: $1; $NAME tidak diubah."
  exit 1
}

# Tulis ulang file: baris HOST_PIN lama diganti di tempat, baris lain dibiarkan.
# Hanya builtin bash (printf, read), jadi PIN tidak muncul di daftar proses.
write_tmp() {
  local line replaced=0
  if [ -f "$TARGET" ]; then
    while IFS= read -r line || [ -n "$line" ]; do
      if [[ "$line" =~ $PIN_LINE_RE ]]; then
        if [ "$replaced" -eq 0 ]; then
          printf "HOST_PIN='%s'\n" "$PIN" || return 1
          replaced=1
        fi
        continue
      fi
      printf '%s\n' "$line" || return 1
    done < "$TARGET" || return 1
  fi
  if [ "$replaced" -eq 0 ]; then
    printf "HOST_PIN='%s'\n" "$PIN" || return 1
  fi
  return 0
}

umask 077
# Nama file sementara tertutup .gitignore (.env*.pin-tmp.*) dan berada di folder yang sama
# dengan file tujuan, jadi mv di akhir atomik.
TMP="$(mktemp "$DIR/$(basename "$TARGET").pin-tmp.XXXXXX" 2>/dev/null)" || { TMP=""; fail "gagal membuat file sementara di $DIR"; }
write_tmp > "$TMP" || fail "gagal menulis file sementara (disk penuh?)"
unset PIN
grep -Eq "$PIN_OK_RE" "$TMP" || fail "file sementara tidak berisi HOST_PIN yang benar"

mv -f "$TMP" "$TARGET" || fail "gagal mengganti $NAME"
TMP=""
chmod 600 "$TARGET" 2>/dev/null || echo "PIN bandar: peringatan, izin $NAME tidak bisa diubah ke 600."
if [ "$FROM_START" -eq 1 ]; then
  echo "PIN bandar: tersimpan di $NAME."
else
  echo "PIN bandar: tersimpan di $NAME. Berlaku setelah server dinyalakan ulang."
fi
