#!/bin/bash
# Uploads the public landing page and refreshes the nginx site config.
#
# Usage:  ./deploy/deploy-landing.sh            (run from the repo root)
set -euo pipefail

SERVER="root@91.98.172.28"
SSH_KEY="$HOME/.ssh/merr_server"
REMOTE_DIR="/var/www/peto-landing"

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"

echo "→ Uploading landing page to $REMOTE_DIR..."
ssh -i "$SSH_KEY" -o BatchMode=yes "$SERVER" "mkdir -p $REMOTE_DIR"
rsync -az --delete -e "ssh -i $SSH_KEY" "$REPO/landing/" "$SERVER:$REMOTE_DIR/"
ssh -i "$SSH_KEY" -o BatchMode=yes "$SERVER" "chown -R www-data:www-data $REMOTE_DIR"

echo "→ Updating nginx config..."
scp -i "$SSH_KEY" "$HERE/nginx/peto.conf" "$SERVER:/etc/nginx/sites-available/peto"
ssh -i "$SSH_KEY" -o BatchMode=yes "$SERVER" "nginx -t && systemctl reload nginx"

echo "→ Verifying..."
code=$(ssh -i "$SSH_KEY" -o BatchMode=yes "$SERVER" "curl -sk -o /dev/null -w '%{http_code}' https://127.0.0.1/ -H 'Host: petoo.duckdns.org'")
[ "$code" = "200" ] && echo "✓ Landing live at https://petoo.duckdns.org/" \
  || { echo "✗ Got HTTP $code from /"; exit 1; }
