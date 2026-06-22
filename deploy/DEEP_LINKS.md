# Email -> App deep links

## Why the old buttons did nothing
The email CTAs linked to `peto://` (a custom URL scheme). Gmail, Outlook and
Apple Mail strip or refuse custom-scheme links for security, so the buttons were
dead. The fix is the industry-standard pattern: **https links** that open the app.

## How it works now (live, no app rebuild needed)
1. Emails link to `https://petoo.duckdns.org/open?to=<screen>`
   (e.g. `?to=verify-email`). https is never stripped by mail clients.
   - verify email -> `verify-email` / `business-verify-email`
   - password reset -> `forgot-password` / `business-forgot-password`
2. nginx serves `/open` from `landing/open.html` (a tiny "Opening Peto..." page).
   On a phone it bounces into the app via the scheme
   (`peto://open?to=...`, or an Android `intent://`), with an "Open Peto" button
   as fallback. On desktop / no app, it just shows the page.
3. In the app, `src/app/open.tsx` validates `to` against an allow-list and
   forwards to that screen (falls back to Home). Both the https universal link
   and the scheme bounce converge here.

This already works on devices that have the app. The only rough edge is a brief
Safari/Chrome flash before the app opens, because the https link is not yet a
verified Universal/App Link. Removing that flash is the optional upgrade below.

## Upgrade: Universal Links (iOS) + App Links (Android) -> no browser flash
This makes tapping the https link open the app **directly**. It needs a fresh
EAS build (native entitlement / intent filter) plus two signing values.

### 1. Get the two values
```
eas credentials            # iOS  -> Apple Team ID (10 chars, e.g. ABCDE12345)
eas credentials            # Android -> SHA-256 fingerprint of the upload/play key
```

### 2. Serve the association files (nginx, then `./deploy/deploy.sh` ships landing/)
Create `landing/.well-known/apple-app-site-association` (NO file extension,
served as application/json):
```json
{ "applinks": { "apps": [], "details": [
  { "appID": "<TEAM_ID>.com.firmatgroup.peto", "paths": ["/open", "/open/*"] }
] } }
```
Create `landing/.well-known/assetlinks.json`:
```json
[{ "relation": ["delegate_permission/common.handle_all_urls"],
   "target": { "namespace": "android_app", "package_name": "com.peto.app",
   "sha256_cert_fingerprints": ["<SHA256_FINGERPRINT>"] } }]
```
Add to `deploy/nginx/peto.conf` (before `location /`):
```nginx
location = /.well-known/apple-app-site-association {
    root /var/www/peto-landing; default_type application/json;
}
location = /.well-known/assetlinks.json {
    root /var/www/peto-landing; default_type application/json;
}
```

### 3. app.json (takes effect on the next build only)
```json
"ios":     { "associatedDomains": ["applinks:petoo.duckdns.org"] },
"android": { "intentFilters": [{
  "action": "VIEW", "autoVerify": true,
  "data": [{ "scheme": "https", "host": "petoo.duckdns.org", "pathPrefix": "/open" }],
  "category": ["BROWSABLE", "DEFAULT"]
}] }
```

### 4. Rebuild
`eas build` (both platforms). After install, tapping the email button opens the
app with no browser in between; `open.html` stays as the fallback for devices
without the app.
