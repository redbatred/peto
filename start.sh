#!/usr/bin/env bash
#
# Peto — one-command dev launcher.
#
# Boots the Express/Prisma backend and the Expo app together, wiring the app to
# the local API. Prepares the database (generate → migrate → seed-if-empty) and
# waits for the backend health check before starting the frontend.
#
# Usage:
#   ./start.sh              # backend + Expo (web) — default
#   ./start.sh web          # backend + Expo web
#   ./start.sh ios          # backend + Expo, open iOS simulator
#   ./start.sh android      # backend + Expo, open Android emulator
#   ./start.sh server       # backend only
#   PORT=4000 ./start.sh    # override API port (default 4000)
#
set -euo pipefail

# ── Paths & config ──────────────────────────────────────────────────────────
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_DIR="$ROOT_DIR/server"
TARGET="${1:-web}"
API_PORT="${PORT:-4000}"
API_URL="http://localhost:${API_PORT}"

# ── Pretty logging ──────────────────────────────────────────────────────────
c_reset="\033[0m"; c_blue="\033[34m"; c_green="\033[32m"; c_yellow="\033[33m"; c_red="\033[31m"
log()  { printf "${c_blue}▶ %s${c_reset}\n" "$*"; }
ok()   { printf "${c_green}✓ %s${c_reset}\n" "$*"; }
warn() { printf "${c_yellow}! %s${c_reset}\n" "$*"; }
err()  { printf "${c_red}✗ %s${c_reset}\n" "$*" >&2; }

SERVER_PID=""
cleanup() {
  if [[ -n "$SERVER_PID" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    log "Shutting down backend (pid $SERVER_PID)…"
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# ── Dependencies ────────────────────────────────────────────────────────────
command -v node >/dev/null 2>&1 || { err "node is not installed"; exit 1; }

if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
  log "Installing app dependencies…"
  (cd "$ROOT_DIR" && npm install)
fi
if [[ ! -d "$SERVER_DIR/node_modules" ]]; then
  log "Installing server dependencies…"
  (cd "$SERVER_DIR" && npm install)
fi

# ── Backend: env, database, prisma ──────────────────────────────────────────
if [[ ! -f "$SERVER_DIR/.env" ]]; then
  warn "server/.env missing — copying from .env.example"
  cp "$SERVER_DIR/.env.example" "$SERVER_DIR/.env"
fi

# Parse host:port out of DATABASE_URL to probe Postgres reachability.
DB_URL="$(grep -E '^DATABASE_URL=' "$SERVER_DIR/.env" | head -1 | cut -d= -f2- | tr -d '"')"
DB_HOSTPORT="$(printf '%s' "$DB_URL" | sed -E 's|.*@([^/]+)/.*|\1|')"
DB_HOST="${DB_HOSTPORT%%:*}"
DB_PORT="${DB_HOSTPORT##*:}"
[[ "$DB_PORT" == "$DB_HOST" ]] && DB_PORT="5432"

log "Checking Postgres at ${DB_HOST}:${DB_PORT}…"
if ! nc -z "$DB_HOST" "$DB_PORT" 2>/dev/null; then
  err "Postgres is not reachable at ${DB_HOST}:${DB_PORT}."
  err "Start it (e.g. 'brew services start postgresql@15') or update server/.env DATABASE_URL."
  exit 1
fi
ok "Postgres is up"

log "Generating Prisma client + applying migrations…"
(cd "$SERVER_DIR" && npx prisma generate >/dev/null && npx prisma migrate deploy)

# Seed only when the database is empty, so re-runs don't duplicate data.
USER_COUNT="$(cd "$SERVER_DIR" && node -e "
  const { PrismaClient } = require('@prisma/client');
  const p = new PrismaClient();
  p.user.count().then(n => { console.log(n); return p.\$disconnect(); }).catch(() => { console.log('err'); process.exit(0); });
" 2>/dev/null || echo "err")"

if [[ "$USER_COUNT" == "0" ]]; then
  log "Database is empty — seeding sample data…"
  (cd "$SERVER_DIR" && npm run prisma:seed)
elif [[ "$USER_COUNT" == "err" ]]; then
  warn "Could not read database state — skipping auto-seed."
else
  ok "Database already has data (${USER_COUNT} users) — skipping seed"
fi

# ── Start backend ───────────────────────────────────────────────────────────
log "Starting backend on ${API_URL}…"
(cd "$SERVER_DIR" && PORT="$API_PORT" npm run dev) &
SERVER_PID=$!

log "Waiting for backend health check…"
for i in $(seq 1 40); do
  if curl -fsS "${API_URL}/health" >/dev/null 2>&1; then
    ok "Backend healthy at ${API_URL}"
    break
  fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    err "Backend process exited before becoming healthy."
    exit 1
  fi
  sleep 0.5
  [[ "$i" == "40" ]] && { err "Backend did not become healthy in time."; exit 1; }
done

if [[ "$TARGET" == "server" ]]; then
  ok "Backend running. Press Ctrl+C to stop."
  wait "$SERVER_PID"
  exit 0
fi

# ── Start frontend ──────────────────────────────────────────────────────────
export EXPO_PUBLIC_API_URL="$API_URL"
ok "App will talk to API at ${EXPO_PUBLIC_API_URL}"
log "Starting Expo (${TARGET})…"

cd "$ROOT_DIR"
case "$TARGET" in
  web)     exec npx expo start --web ;;
  ios)     exec npx expo start --ios ;;
  android) exec npx expo start --android ;;
  *)       exec npx expo start ;;
esac
