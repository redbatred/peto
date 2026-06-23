# In-app booking payments (Mangopay) — Phase 2

The customer can pay for a booking in the app with a card. It's **off by default**
and OTA-safe: until the keys below are set, the app only shows "Pay at the clinic"
and the backend reports payments unavailable (nothing breaks).

## How it works
1. Booking confirm screen offers **Pay now (card)** vs **Pay at the clinic** (only
   when payments are live AND the service is priced in a Mangopay currency).
2. Pay-now creates a Mangopay **hosted card PayIn**; the app opens it with
   `expo-web-browser` (no native build needed). The customer enters their card on
   Mangopay's PCI page and is redirected back via the `/open` deep link.
3. The **payment-result screen** polls our backend for the outcome (success /
   failed / pending). The Mangopay **webhook** (`/api/webhooks/mangopay`) is the
   source of truth.
4. On success the booking's **commission is settled in-app** — it drops out of the
   clinic's monthly statement instead of being billed.
   `BookingPayment` records the charge; `Appointment.payment` links it.

## Activate (sandbox first)
Set on the prod server (`/root/peto/backend/.env`), then `./deploy/deploy.sh`:
```
PAYMENT_PROVIDER=mangopay
MANGOPAY_CLIENT_ID=<your client id>
MANGOPAY_API_KEY=<your api key>
MANGOPAY_BASE_URL=https://api.sandbox.mangopay.com   # prod: https://api.mangopay.com
MANGOPAY_WALLET_ID=<Peto platform wallet id>
PUBLIC_WEB_URL=https://petoo.duckdns.org             # already the default
```
Then in the Mangopay dashboard register a **hook** for `PAYIN_NORMAL_SUCCEEDED`
and `PAYIN_NORMAL_FAILED` pointing at `https://petoo.duckdns.org/api/webhooks/mangopay`.

## Important notes
- **Currency:** Mangopay settles EUR / USD / GBP, **not** Albanian Lek (ALL). ALL-priced
  services stay pay-at-clinic. Price services in EUR to enable in-app pay.
- **Currently** the PayIn credits Peto's platform wallet and settles the commission.
  The clinic's net payout is **deferred (Phase 2b)**: it needs each clinic onboarded
  as a Mangopay user + wallet + verified bank (KYC), then a Transfer (commission ->
  Peto) + scheduled PayOut to the clinic. The schema already has
  `Clinic.mangopayUserId` / `mangopayWalletId` for this. Until clinics are onboarded,
  run in-app pay only for clinics you settle with manually, or keep it sandbox-only.
- All money is handled by Mangopay (a licensed PSP), which is what keeps Peto from
  needing a Bank of Albania license to hold funds.
