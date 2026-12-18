#!/bin/bash
# Uploads the public landing page and refreshes the nginx site config.
#
# Usage:  ./deploy/deploy-landing.sh            (run from the repo root)
set -euo pipefail

REMOTE_DIR="/var/www/peto-landing"

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"

# PETO_SERVER and PETO_SSH_KEY can come from the environment or from
# deploy/deploy.secrets.sh (see deploy.secrets.example.sh).
if [ -f "$HERE/deploy.secrets.sh" ]; then
  # shellcheck source=/dev/null
  source "$HERE/deploy.secrets.sh"
fi
SERVER="${PETO_SERVER:?set PETO_SERVER to user@host}"
SSH_KEY="${PETO_SSH_KEY:-$HOME/.ssh/id_ed25519}"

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
