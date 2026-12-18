#!/bin/bash
# Copy to deploy/deploy.secrets.sh (gitignored) and fill with real values.
# Generate strong values with: openssl rand -hex 32

# Deploy target, read by deploy.sh, deploy-admin.sh and deploy-landing.sh.
# The scripts write to /root/peto, /var/www and /etc/nginx, so use a root login.
export PETO_SERVER="root@<server-ip>"
# SSH private key for that login (optional; defaults to ~/.ssh/id_ed25519).
export PETO_SSH_KEY="$HOME/.ssh/id_ed25519"

export PETO_DB_PASSWORD="change-me-db-password"
export PETO_JWT_ACCESS_SECRET="change-me-32-plus-char-random"
export PETO_JWT_REFRESH_SECRET="change-me-32-plus-char-random"
export PETO_GOOGLE_WEB_CLIENT_ID="...web.apps.googleusercontent.com"
export PETO_GOOGLE_IOS_CLIENT_ID="...ios.apps.googleusercontent.com"
export PETO_GOOGLE_ANDROID_CLIENT_ID="...android.apps.googleusercontent.com"
