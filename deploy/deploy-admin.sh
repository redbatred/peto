#!/bin/bash
# Builds the admin panel SPA and uploads it to the production server.
# The backend API it talks to is deployed separately via deploy/deploy.sh.
#
# Usage:  ./deploy/deploy-admin.sh            (run from the repo root)
set -euo pipefail

SERVER="root@91.98.172.28"
SSH_KEY="$HOME/.ssh/merr_server"
REMOTE_DIR="/var/www/peto-admin"

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"

echo "→ Building admin SPA..."
cd "$REPO/admin"
npm install --silent
npm run build

echo "→ Uploading to $REMOTE_DIR..."
rsync -az --delete -e "ssh -i $SSH_KEY" dist/ "$SERVER:$REMOTE_DIR/"
ssh -i "$SSH_KEY" -o BatchMode=yes "$SERVER" "chown -R www-data:www-data $REMOTE_DIR"

echo "→ Verifying..."
code=$(curl -s -o /dev/null -w '%{http_code}' https://petoo.duckdns.org/admin/)
[ "$code" = "200" ] && echo "✓ Admin panel live at https://petoo.duckdns.org/admin/" \
  || { echo "✗ Got HTTP $code from /admin/"; exit 1; }
