# Deploying Peto

> **LIVE:** API is up at **https://petoo.duckdns.org** (TLS via Let's Encrypt,
> auto-renewing; HTTP redirects to HTTPS). WebSocket works over WSS. The app's
> preview/production EAS builds already point here (see `eas.json`).

Peto's backend runs on the **shared server (91.98.172.28)** alongside merr/fixo,
barber and renthub, fully isolated:

| Resource      | Peto                                  | Notes                                  |
|---------------|---------------------------------------|----------------------------------------|
| Code dir      | `/root/peto/backend`                  | separate from `/root/merr`             |
| Process (pm2) | `peto-api`                            | merr uses `merr-api` / `merr-admin`    |
| Port          | `127.0.0.1:4000`                      | merr-api=3000, merr-admin=3001         |
| Database      | `peto` role + `peto` DB on PG16 :5432 | merr's DB untouched                    |
| Reverse proxy | nginx site `peto`                     | `deploy/nginx/peto.conf`               |

Nothing in this process modifies any other project's files, DB, pm2 process, or
nginx site.

## One-time setup (already done)

1. **Secrets** — generated into `deploy/deploy.secrets.sh` (gitignored):
   `PETO_DB_PASSWORD`, `PETO_JWT_ACCESS_SECRET`, `PETO_JWT_REFRESH_SECRET`.
2. **Database** — created an isolated `peto` role + `peto` database on the
   server's PostgreSQL 16, owner `peto` (so Prisma migrations run).

## Deploy / redeploy the backend

From the repo root:

```bash
./deploy/deploy.sh
```

This rsyncs `server/` to `/root/peto/backend`, writes `.env` on first run (never
clobbers it later), then on the server runs `npm install`, `prisma generate`,
`npm run build`, `prisma migrate deploy`, and (re)starts the `peto-api` pm2
process. Ends with a `/health` check.

## Make it reachable (the URL step)

The backend listens on `127.0.0.1:4000`. To expose it over HTTPS:

1. Point a domain/subdomain (A record) at `91.98.172.28`
   (e.g. `api.peto.example.com`, or a new DuckDNS subdomain).
2. Install the nginx site and set your domain:
   ```bash
   sudo cp deploy/nginx/peto.conf /etc/nginx/sites-available/peto
   sudo sed -i 's/api.YOURDOMAIN.com/api.peto.example.com/' /etc/nginx/sites-available/peto
   sudo ln -sf /etc/nginx/sites-available/peto /etc/nginx/sites-enabled/peto
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d api.peto.example.com
   ```

## Point the mobile app at production

Set in the app's `.env` (repo root), then rebuild via EAS / Expo:

```
EXPO_PUBLIC_API_URL=https://api.peto.example.com
```

`src/lib/config.ts` reads it: `API_BASE_URL = EXPO_PUBLIC_API_URL + '/api'` and
the WebSocket connects to `EXPO_PUBLIC_API_URL` directly. nginx proxies both the
REST API and the Socket.IO upgrade to `:4000`.

## Operations

```bash
ssh -i ~/.ssh/merr_server root@91.98.172.28
pm2 logs peto-api          # tail logs
pm2 restart peto-api       # restart
pm2 status                 # all processes (peto-api alongside merr-*)
```
