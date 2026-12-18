# Deploying Peto

> **LIVE:** the production instance runs at **https://petoo.duckdns.org** (TLS via
> Let's Encrypt, auto-renewing; HTTP redirects to HTTPS). WebSocket works over WSS.
> The app's preview/production EAS builds point here (see `eas.json`).

Everything runs on one Linux server with Node.js, pm2, PostgreSQL and nginx:

| Resource      | Peto                                                        |
|---------------|-------------------------------------------------------------|
| Code dir      | `/root/peto/backend`                                        |
| Process (pm2) | `peto-api`                                                  |
| Port          | `127.0.0.1:4000` (not exposed; nginx proxies to it)         |
| Database      | `peto` role + `peto` database on PostgreSQL 16, port 5432   |
| Landing page  | `/var/www/peto-landing`                                     |
| Admin panel   | `/var/www/peto-admin`, served at `/admin/`                  |
| Reverse proxy | nginx site `peto` (`deploy/nginx/peto.conf`)                |

## Configure the deploy scripts

```bash
cp deploy/deploy.secrets.example.sh deploy/deploy.secrets.sh   # gitignored
```

Fill it in:

- `PETO_SERVER`: the SSH login for the server, e.g. `root@<server-ip>`. The
  scripts write to `/root/peto`, `/var/www` and `/etc/nginx`, so use a root login.
- `PETO_SSH_KEY`: the private key for that login (optional; defaults to
  `~/.ssh/id_ed25519`).
- `PETO_DB_PASSWORD`, `PETO_JWT_ACCESS_SECRET`, `PETO_JWT_REFRESH_SECRET`
  (generate with `openssl rand -hex 32`) and the three `PETO_GOOGLE_*_CLIENT_ID`
  values.

All three scripts read this file. `PETO_SERVER` and `PETO_SSH_KEY` can also be
exported in your shell instead.

The scripts, `deploy/nginx/peto.conf` and the EAS profiles in `eas.json` use the
domain `petoo.duckdns.org`. Replace it with your own domain if you deploy elsewhere.

## One-time server setup

1. **Database:** create a `peto` role (password = `PETO_DB_PASSWORD`) and a `peto`
   database owned by it, so Prisma migrations can run.
2. **Domain:** point an A record (e.g. a DuckDNS subdomain) at `<server-ip>`.
3. **nginx + HTTPS:** install the site and request a certificate:
   ```bash
   sudo cp deploy/nginx/peto.conf /etc/nginx/sites-available/peto
   sudo ln -sf /etc/nginx/sites-available/peto /etc/nginx/sites-enabled/peto
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d <your-domain>
   ```

## Deploy / redeploy the backend

From the repo root:

```bash
./deploy/deploy.sh
```

This rsyncs `server/` to `/root/peto/backend` and `landing/` to
`/var/www/peto-landing`, and writes `.env` on first run (never clobbers it later).
Then, on the server, it runs `npm install`, `prisma generate`, `npm run build` and
`prisma migrate deploy`, and (re)starts the `peto-api` pm2 process. It ends with
a `/health` check.

## Deploy the admin panel and the landing page

```bash
./deploy/deploy-admin.sh     # builds admin/ and uploads it to /var/www/peto-admin
./deploy/deploy-landing.sh   # uploads landing/ and nginx/peto.conf, then reloads nginx
```

Both scripts finish by checking that the page answers with HTTP 200.

## Point the mobile app at production

The EAS `preview` and `production` profiles set `EXPO_PUBLIC_API_URL`. For a local
build, set it in the app's `.env` (repo root):

```
EXPO_PUBLIC_API_URL=https://<your-domain>
```

`src/lib/config.ts` reads it: `API_BASE_URL = EXPO_PUBLIC_API_URL + '/api'`, and
the WebSocket connects to `EXPO_PUBLIC_API_URL` directly. nginx proxies both the
REST API and the Socket.IO upgrade to `:4000`.

## Operations

```bash
ssh -i "$PETO_SSH_KEY" "$PETO_SERVER"
pm2 logs peto-api          # tail logs
pm2 restart peto-api       # restart
pm2 status                 # process list
```
