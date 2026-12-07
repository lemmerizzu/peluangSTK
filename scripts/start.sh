#!/usr/bin/env bash
# Malam presentasi dalam satu perintah: npm start
# Urutan: cek port -> Docker -> Supabase (+ db:wait, db:migrate) -> PIN bandar -> Tailscale
#         -> build + server -> Funnel -> buka layar bandar. Ctrl+C mematikan semuanya.
# Opsi: --no-funnel  --no-open  --no-docker (lewati Docker + Supabase)
# Env : PORT (default 8787 atau PORT di .env.local), SUPABASE_DIR (default ~/supabase/docker),
#       DB_CONTAINER (default supabase-db), ENV_FILE (default .env.local di root repo).
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1

NO_FUNNEL=0
NO_OPEN=0
NO_DOCKER=0
for arg in "$@"; do
  case "$arg" in
    --no-funnel) NO_FUNNEL=1 ;;
    --no-open) NO_OPEN=1 ;;
    --no-docker) NO_DOCKER=1 ;;
    -h|--help)
      sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Opsi tidak dikenal: $arg (pakai --no-funnel, --no-open, --no-docker, --help)" >&2
      exit 2
      ;;
  esac
done

export ENV_FILE="${ENV_FILE:-$ROOT/.env.local}"
SUPABASE_DIR="${SUPABASE_DIR:-$HOME/supabase/docker}"
DB_CONTAINER="${DB_CONTAINER:-supabase-db}"
DEFAULT_PORT=8787

# PORT: env dulu, lalu baris PORT=... di .env.local (hanya angkanya yang dibaca), lalu 8787.
if [ -z "${PORT:-}" ] && [ -f "$ENV_FILE" ]; then
  PORT="$(sed -n "s/^[[:space:]]*PORT[[:space:]]*=[[:space:]]*[\"']\{0,1\}\([0-9]\{1,5\}\).*/\1/p" "$ENV_FILE" | tail -n 1)"
fi
PORT="${PORT:-$DEFAULT_PORT}"
case "$PORT" in
  ''|*[!0-9]*) echo "PORT tidak valid: $PORT" >&2; exit 2 ;;
esac
export PORT

BANDAR_URL="http://localhost:${PORT}/bandar"
LOG_DIR="$(mktemp -d "${TMPDIR:-/tmp}/peluangstk-start.XXXXXX")"
SERVER_PID=""
FUNNEL_PID=""
STARTED=0
CLEANED=0

say() { printf '%s\n' "$*"; }

port_busy() {
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1 || nc -z -G 1 127.0.0.1 "$PORT" >/dev/null 2>&1
}

health_ok() {
  curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1
}

alive() { [ -n "$1" ] && kill -0 "$1" 2>/dev/null; }

cleanup() {
  [ "$CLEANED" -eq 1 ] && return
  CLEANED=1
  trap - INT TERM HUP
  alive "$FUNNEL_PID" && kill -TERM "$FUNNEL_PID" 2>/dev/null
  alive "$SERVER_PID" && kill -TERM "$SERVER_PID" 2>/dev/null
  # Beri waktu berhenti rapi (server menutup koneksi database, maks. ~3 detik), lalu paksa.
  local i=0
  while [ "$i" -lt 60 ] && { alive "$SERVER_PID" || alive "$FUNNEL_PID"; }; do
    sleep 0.1
    i=$((i + 1))
  done
  alive "$FUNNEL_PID" && kill -KILL "$FUNNEL_PID" 2>/dev/null
  alive "$SERVER_PID" && kill -KILL "$SERVER_PID" 2>/dev/null
  wait 2>/dev/null
  rm -rf "$LOG_DIR"
  if [ "$STARTED" -eq 1 ]; then
    say "Server dan Funnel sudah dimatikan. Sampai jumpa, semoga presentasinya lancar!"
  fi
}
trap 'cleanup; exit 130' INT
trap 'cleanup; exit 143' TERM
trap 'cleanup; exit 129' HUP
trap 'cleanup' EXIT

# ---------------------------------------------------------------------------
# 1. Port
if port_busy; then
  if health_ok; then
    say "[1/6] Port ${PORT} sudah dipakai: server PeluangSTK sepertinya sudah jalan. Tidak menyalakan yang kedua."
    say "      Layar bandar: ${BANDAR_URL}"
    [ "$NO_OPEN" -eq 0 ] && open "$BANDAR_URL" >/dev/null 2>&1
    exit 0
  fi
  say "[1/6] Port ${PORT} sudah dipakai program lain (bukan server PeluangSTK)."
  say "      Tutup program itu, atau pakai port lain: PORT=9000 npm start"
  exit 1
fi
say "[1/6] Port ${PORT} kosong."

if [ ! -f "$ENV_FILE" ] || ! grep -Eq '^[[:space:]]*(export[[:space:]]+)?PGHOST[[:space:]]*=' "$ENV_FILE"; then
  say "      $(basename "$ENV_FILE") belum berisi koneksi database (PGHOST, PGUSER, ...). Lihat README bagian Menjalankan."
  exit 1
fi

# ---------------------------------------------------------------------------
# 2. Docker  +  3. Supabase
if [ "$NO_DOCKER" -eq 1 ]; then
  say "[2/6] Docker: dilewati (--no-docker)."
  say "[3/6] Supabase: dilewati (--no-docker)."
else
  if ! command -v docker >/dev/null 2>&1; then
    say "[2/6] Perintah docker tidak ditemukan. Pasang Docker Desktop, atau jalankan dengan --no-docker kalau database ada di tempat lain."
    exit 1
  fi
  if docker info >/dev/null 2>&1; then
    say "[2/6] Docker sudah jalan."
  else
    say "[2/6] Docker belum jalan, membuka Docker Desktop..."
    open -a Docker >/dev/null 2>&1 || { say "      Docker Desktop tidak bisa dibuka. Buka manual lalu jalankan npm start lagi."; exit 1; }
    waited=0
    until docker info >/dev/null 2>&1; do
      if [ "$waited" -ge 150 ]; then
        say "      Docker belum siap setelah ${waited} detik. Cek jendela Docker Desktop (mungkin minta izin/update), lalu jalankan npm start lagi."
        exit 1
      fi
      sleep 2
      waited=$((waited + 2))
      [ $((waited % 10)) -eq 0 ] && say "      masih menunggu Docker... (${waited} detik)"
    done
    say "      Docker siap (${waited} detik)."
  fi

  db_state="$(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$DB_CONTAINER" 2>/dev/null)"
  case "$db_state" in
    "running healthy")
      say "[3/6] Supabase sudah jalan." ;;
    running*)
      say "[3/6] Supabase sedang menyala (${db_state#running })." ;;
    *)
      if [ ! -f "$SUPABASE_DIR/docker-compose.yml" ] && [ ! -f "$SUPABASE_DIR/compose.yml" ]; then
        say "[3/6] Folder Supabase tidak ditemukan di $SUPABASE_DIR."
        say "      Set SUPABASE_DIR=/path/ke/supabase/docker, atau pakai --no-docker."
        exit 1
      fi
      say "[3/6] Menyalakan Supabase (docker compose up -d)..."
      if ! (cd "$SUPABASE_DIR" && docker compose up -d) >"$LOG_DIR/compose.log" 2>&1; then
        tail -n 20 "$LOG_DIR/compose.log"
        say "      docker compose up gagal (lihat pesan di atas)."
        exit 1
      fi
      ;;
  esac
  node --env-file-if-exists="$ENV_FILE" --import tsx scripts/db-wait.ts || exit 1
  node --env-file-if-exists="$ENV_FILE" --import tsx server/migrate.ts || exit 1
fi

# ---------------------------------------------------------------------------
# 4. PIN bandar
printf '[4/6] '
"$ROOT/scripts/set-pin.sh" --if-missing || exit 1

# ---------------------------------------------------------------------------
# 5. Tailscale
TS=""
TS_OK=0
if [ "$NO_FUNNEL" -eq 1 ]; then
  say "[5/6] Tailscale: dilewati (--no-funnel). Pemain masuk lewat Wi-Fi yang sama."
else
  if command -v tailscale >/dev/null 2>&1; then
    TS="tailscale"
  elif [ -x /Applications/Tailscale.app/Contents/MacOS/Tailscale ]; then
    TS="/Applications/Tailscale.app/Contents/MacOS/Tailscale"
  fi
  ts_state() { "$TS" status --json 2>/dev/null | sed -n 's/.*"BackendState": *"\([^"]*\)".*/\1/p' | head -n 1; }
  if [ -z "$TS" ]; then
    say "[5/6] Tailscale tidak terpasang. Pemain hanya bisa masuk lewat Wi-Fi yang sama; lanjut tanpa Funnel."
  else
    state="$(ts_state)"
    if [ "$state" != "Running" ]; then
      say "[5/6] Tailscale belum terhubung, membuka aplikasinya..."
      open -a Tailscale >/dev/null 2>&1
      waited=0
      while [ "$waited" -lt 20 ]; do
        sleep 2
        waited=$((waited + 2))
        state="$(ts_state)"
        [ "$state" = "Running" ] && break
        [ "$state" = "NeedsLogin" ] && break
      done
    fi
    if [ "$state" = "Running" ]; then
      TS_OK=1
      say "[5/6] Tailscale terhubung."
    else
      say "      Tailscale belum terhubung (status: ${state:-tidak jalan}). Pemain hanya bisa masuk lewat Wi-Fi yang sama; lanjut tanpa Funnel."
      say "      Setelah ikon Tailscale di menu bar Connected, jalankan scripts/funnel.sh di terminal lain."
    fi
  fi
fi

# ---------------------------------------------------------------------------
# 6. Build + server (+ Funnel, + layar bandar)
if [ ! -d "$ROOT/node_modules" ]; then
  say "[6/6] Dependensi belum terpasang, menjalankan npm install..."
  npm install --no-audit --no-fund >"$LOG_DIR/install.log" 2>&1 || { tail -n 20 "$LOG_DIR/install.log"; say "      npm install gagal."; exit 1; }
fi
say "[6/6] Build klien + server..."
if ! npm run -s build >"$LOG_DIR/build.log" 2>&1; then
  tail -n 40 "$LOG_DIR/build.log"
  say "      Build gagal (lihat pesan di atas)."
  exit 1
fi
say "      Build selesai. Menyalakan server di port ${PORT}..."

# Sama dengan `npm run kelas:server`, tapi langsung node supaya Ctrl+C bisa mematikannya dengan pasti.
node --env-file-if-exists="$ENV_FILE" --import tsx server/index.ts &
SERVER_PID=$!
STARTED=1

waited=0
until health_ok; do
  if ! alive "$SERVER_PID"; then
    wait "$SERVER_PID" 2>/dev/null
    say "Server berhenti sebelum siap (lihat pesan di atas)."
    exit 1
  fi
  if [ "$waited" -ge 180 ]; then
    say "Server belum menjawab di port ${PORT} setelah 90 detik."
    exit 1
  fi
  sleep 0.5
  waited=$((waited + 1))
done

if [ "$NO_FUNNEL" -eq 0 ] && [ "$TS_OK" -eq 1 ]; then
  DNS_NAME="$("$TS" status --json 2>/dev/null | sed -n 's/.*"DNSName": *"\([^"]*\)\.".*/\1/p' | head -n 1)"
  if [ "$PORT" != "$DEFAULT_PORT" ]; then
    say "Funnel: dilewati karena port bukan ${DEFAULT_PORT}. Pemain masuk lewat Wi-Fi yang sama."
  elif "$TS" funnel status --json 2>/dev/null | grep -q "\"http://127.0.0.1:${PORT}\""; then
    say "Funnel: sudah aktif dari proses lain, dipakai. URL pemain: https://${DNS_NAME}/main"
  else
    "$TS" funnel "$PORT" >"$LOG_DIR/funnel.log" 2>&1 &
    FUNNEL_PID=$!
    sleep 4
    if ! alive "$FUNNEL_PID"; then
      wait "$FUNNEL_PID" 2>/dev/null
      FUNNEL_PID=""
      sed 's/^/      /' "$LOG_DIR/funnel.log" | tail -n 10
      say "Funnel gagal; pemain hanya bisa masuk lewat Wi-Fi yang sama. Penyebab paling sering:"
      say "      1. Funnel belum diizinkan untuk tailnet ini (buka tautan persetujuan di pesan di atas)."
      say "      2. HTTPS certificates belum dinyalakan (admin console > DNS > HTTPS)."
    elif grep -q 'login.tailscale.com' "$LOG_DIR/funnel.log"; then
      grep 'https://' "$LOG_DIR/funnel.log" | sed 's/^/      /'
      say "Funnel menunggu persetujuan: buka tautan di atas. URL pemain nanti: https://${DNS_NAME}/main"
    else
      say "Funnel aktif: https://${DNS_NAME}/main  (QR di layar bandar ikut berganti dalam ±30 detik)"
    fi
  fi
fi

if [ "$NO_OPEN" -eq 0 ]; then
  open "$BANDAR_URL" >/dev/null 2>&1 && say "Layar bandar dibuka: ${BANDAR_URL}"
else
  say "Layar bandar: ${BANDAR_URL}"
fi
say "Siap. Biarkan terminal ini terbuka; tekan Ctrl+C untuk mematikan server dan Funnel."

# Tetap di depan sambil menampilkan log server, sampai server berhenti atau Ctrl+C.
wait "$SERVER_PID"
status=$?
SERVER_PID=""
cleanup
exit "$status"
