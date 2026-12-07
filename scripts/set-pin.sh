#!/usr/bin/env bash
# Pasang atau ganti PIN bandar (HOST_PIN) di .env.local.
# Pakai: npm run pin                     (selalu tanya PIN baru)
#        scripts/set-pin.sh --if-missing (hanya tanya kalau HOST_PIN belum ada; dipakai npm start)
# ENV_FILE=/path/ke/file mengganti target (default .env.local di root repo).
# PIN tidak pernah dicetak dan tidak pernah dioper sebagai argumen proses.
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env.local}"
IF_MISSING=0

for arg in "$@"; do
  case "$arg" in
    --if-missing) IF_MISSING=1 ;;
    -h|--help)
      sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Opsi tidak dikenal: $arg (pakai --if-missing atau --help)" >&2
      exit 2
      ;;
  esac
done

# Ada baris HOST_PIN yang isinya tidak kosong? (grep -q: nilai tidak pernah tercetak)
has_pin() {
  [ -f "$ENV_FILE" ] &&
    grep -Eq "^[[:space:]]*(export[[:space:]]+)?HOST_PIN[[:space:]]*=[[:space:]]*('[^']|\"[^\"]|[^[:space:]\"'#])" "$ENV_FILE"
}

if [ "$IF_MISSING" -eq 1 ] && has_pin; then
  echo "PIN bandar: sudah ada di $(basename "$ENV_FILE"), dipakai."
  exit 0
fi

if [ ! -t 0 ] && [ "$IF_MISSING" -eq 0 ]; then
  echo "PIN bandar: butuh terminal untuk mengetik PIN; tidak ada yang diubah."
  exit 1
fi
if [ ! -t 0 ]; then
  echo "PIN bandar: belum diisi dan tidak ada terminal untuk mengetiknya; server akan membuat PIN acak (tercetak saat start)."
  exit 0
fi

if [ "$IF_MISSING" -eq 1 ]; then
  echo "PIN bandar belum ada. Pasang sekarang supaya PIN tetap sama walau server di-restart."
fi
echo "PIN minimal 6 karakter, tanpa spasi dan tanpa tanda kutip satu ('). Ketikan tidak tampil di layar."

valid_pin() {
  local p="$1"
  [ "${#p}" -ge 6 ] && [ "${#p}" -le 64 ] || return 1
  case "$p" in
    *[[:space:][:cntrl:]\']*) return 1 ;;
  esac
  return 0
}

TMP=""
# Ctrl+C di tengah ketikan: kembalikan echo terminal dan buang file sementara.
trap 'stty echo 2>/dev/null; [ -n "$TMP" ] && rm -f "$TMP"; echo; echo "PIN bandar: dibatalkan, tidak ada yang diubah."; exit 130' INT TERM

PIN=""
tries=0
while :; do
  tries=$((tries + 1))
  if [ "$tries" -gt 3 ]; then
    echo "PIN bandar: tiga kali gagal, tidak ada yang diubah. Coba lagi nanti dengan: npm run pin"
    exit 1
  fi
  printf 'PIN baru   : '
  IFS= read -rs p1 || { echo; echo "PIN bandar: dibatalkan."; exit 1; }
  echo
  if ! valid_pin "$p1"; then
    echo "  PIN harus 6-64 karakter, tanpa spasi dan tanpa tanda kutip satu. Ulangi."
    continue
  fi
  printf 'Ulangi PIN : '
  IFS= read -rs p2 || { echo; echo "PIN bandar: dibatalkan."; exit 1; }
  echo
  if [ "$p1" != "$p2" ]; then
    echo "  Dua ketikan tidak sama. Ulangi."
    continue
  fi
  PIN="$p1"
  break
done
unset p1 p2

# Tulis ulang file: baris HOST_PIN lama diganti di tempat, baris lain dibiarkan.
# Hanya builtin bash (printf, read), jadi PIN tidak muncul di daftar proses.
umask 077
DIR="$(dirname "$ENV_FILE")"
TMP="$(mktemp "$DIR/.env-pin.XXXXXX")" || { echo "PIN bandar: gagal membuat file sementara di $DIR."; exit 1; }
replaced=0
PIN_LINE_RE='^[[:space:]]*(export[[:space:]]+)?HOST_PIN[[:space:]]*='
{
  if [ -f "$ENV_FILE" ]; then
    while IFS= read -r line || [ -n "$line" ]; do
      if [[ "$line" =~ $PIN_LINE_RE ]]; then
        if [ "$replaced" -eq 0 ]; then
          printf "HOST_PIN='%s'\n" "$PIN"
          replaced=1
        fi
        continue
      fi
      printf '%s\n' "$line"
    done < "$ENV_FILE"
  fi
  if [ "$replaced" -eq 0 ]; then
    printf "HOST_PIN='%s'\n" "$PIN"
  fi
} > "$TMP"
unset PIN

if [ -L "$ENV_FILE" ]; then
  # Symlink: tulis lewat tautannya supaya targetnya yang berubah.
  cat "$TMP" > "$ENV_FILE" && rm -f "$TMP"
else
  mv -f "$TMP" "$ENV_FILE"
fi
chmod 600 "$ENV_FILE"
echo "PIN bandar: tersimpan di $(basename "$ENV_FILE"). Berlaku setelah server dinyalakan ulang."
