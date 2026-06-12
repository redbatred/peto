#!/bin/bash
# Deploy the Peto backend to the shared server, fully isolated under /root/peto.
# It never touches /root/merr or any other project. Mirrors the merr deploy flow
# (rsync + pm2), but with its own dir, DB, pm2 process and port.
#
# Usage:  ./deploy/deploy.sh            (run from the repo root)
set -euo pipefail

SERVER="root@91.98.172.28"
SSH_KEY="$HOME/.ssh/merr_server"
REMOTE_DIR="/root/peto/backend"
APP_NAME="peto-api"
PORT="4000"

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"

# ─── Secrets ──────────────────────────────────────────────────────────────────
SECRETS_FILE="$HERE/deploy.secrets.sh"
if [ ! -f "$SECRETS_FILE" ]; then
  echo "ERROR: $SECRETS_FILE not found." >&2
  echo "Copy deploy/deploy.secrets.example.sh -> deploy/deploy.secrets.sh and fill it in." >&2
  exit 1
fi
# shellcheck source=/dev/null
source "$SECRETS_FILE"
: "${PETO_DB_PASSWORD:?missing in deploy.secrets.sh}"
: "${PETO_JWT_ACCESS_SECRET:?missing in deploy.secrets.sh}"
: "${PETO_JWT_REFRESH_SECRET:?missing in deploy.secrets.sh}"
: "${PETO_GOOGLE_WEB_CLIENT_ID:?missing in deploy.secrets.sh}"
: "${PETO_GOOGLE_IOS_CLIENT_ID:?missing in deploy.secrets.sh}"
: "${PETO_GOOGLE_ANDROID_CLIENT_ID:?missing in deploy.secrets.sh}"

SSH="ssh -i $SSH_KEY -o BatchMode=yes"

echo "→ Ensuring remote dir exists ($REMOTE_DIR)..."
$SSH "$SERVER" "mkdir -p $REMOTE_DIR"

echo "→ Uploading backend (rsync)..."
rsync -az --delete \
  --exclude 'node_modules' \
  --exclude 'dist' \
  --exclude '.env' \
  --exclude '/uploads/' \
  --exclude '.git' \
  -e "ssh -i $SSH_KEY" \
  "$REPO/server/" "$SERVER:$REMOTE_DIR/"

echo "→ Uploading landing page (rsync)..."
$SSH "$SERVER" "mkdir -p /var/www/peto-landing"
rsync -az --delete \
  -e "ssh -i $SSH_KEY" \
  "$REPO/landing/" "$SERVER:/var/www/peto-landing/"

echo "→ Writing production .env if absent (never clobbers existing secrets)..."
TMPENV="$(mktemp)"
cat > "$TMPENV" <<ENVEOF
NODE_ENV=production
PORT=$PORT
DATABASE_URL=postgresql://peto:$PETO_DB_PASSWORD@127.0.0.1:5432/peto?schema=public
JWT_ACCESS_SECRET=$PETO_JWT_ACCESS_SECRET
JWT_REFRESH_SECRET=$PETO_JWT_REFRESH_SECRET
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=30d
# Same-origin web clients (admin /admin, landing /). Comma-separate to add more.
CORS_ORIGIN=https://petoo.duckdns.org
# Google Sign-In
GOOGLE_WEB_CLIENT_ID=$PETO_GOOGLE_WEB_CLIENT_ID
GOOGLE_IOS_CLIENT_ID=$PETO_GOOGLE_IOS_CLIENT_ID
GOOGLE_ANDROID_CLIENT_ID=$PETO_GOOGLE_ANDROID_CLIENT_ID
# Sentry error monitoring (optional; leave empty to disable)
SENTRY_DSN=${PETO_SENTRY_DSN:-}
SENTRY_TRACES_SAMPLE_RATE=${PETO_SENTRY_TRACES_SAMPLE_RATE:-0}
ENVEOF
$SSH "$SERVER" "test -f $REMOTE_DIR/.env" \
  && echo "  .env already present — leaving it untouched" \
  || { scp -i "$SSH_KEY" -q "$TMPENV" "$SERVER:$REMOTE_DIR/.env"; echo "  wrote new .env"; }
rm -f "$TMPENV"

echo "→ Installing, building, migrating & (re)starting via pm2..."
$SSH "$SERVER" "
  set -e
  cd $REMOTE_DIR
  mkdir -p uploads
  npm install --silent
  npx prisma generate
  npm run build
  npx prisma migrate deploy
  if pm2 describe $APP_NAME > /dev/null 2>&1; then
    pm2 restart $APP_NAME --update-env
  else
    pm2 start dist/index.js --name $APP_NAME --cwd $REMOTE_DIR
  fi
  pm2 save
  echo '✓ Peto backend deploy complete'
"

echo "→ Health check..."
$SSH "$SERVER" "sleep 1; curl -sf http://127.0.0.1:$PORT/health && echo '  /health OK' || echo '  /health FAILED'"
echo "✓ Done. Backend running on 127.0.0.1:$PORT (proxy via deploy/nginx/peto.conf)."
