#!/bin/bash
# Copy to deploy/deploy.secrets.sh (gitignored) and fill with real values.
# Generate strong values with: openssl rand -hex 32
export PETO_DB_PASSWORD="change-me-db-password"
export PETO_JWT_ACCESS_SECRET="change-me-32-plus-char-random"
export PETO_JWT_REFRESH_SECRET="change-me-32-plus-char-random"
export PETO_GOOGLE_WEB_CLIENT_ID="...web.apps.googleusercontent.com"
export PETO_GOOGLE_IOS_CLIENT_ID="...ios.apps.googleusercontent.com"
export PETO_GOOGLE_ANDROID_CLIENT_ID="...android.apps.googleusercontent.com"
