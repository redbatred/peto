# In-app booking payments (Mangopay) — Phase 2

The customer can pay for a booking in the app with a card. It's **off by default**
and OTA-safe: until the keys below are set, the app only shows "Pay at the clinic"
and the backend reports payments unavailable (nothing breaks).

## How it works (Airbnb-style hold/capture/release)
1. Booking confirm offers **Pay now (card)** vs **Pay at the clinic** (only when
   payments are live AND the service is priced in a Mangopay currency).
2. Pay-now opens an in-app **card form**; the card is tokenized **directly with
   Mangopay** (PCI never touches our server) and a **pre-authorization** places a
   **HOLD** for the amount (not a charge). 3DS, if required, runs via
   `expo-web-browser` and bounces back through the `/open` deep link.
3. Lifecycle (wired into the booking state machine):
   - clinic **confirms** -> **capture** the hold (charge) + the commission settles
     in-app (drops out of the clinic's monthly statement);
   - clinic **declines** / customer **cancels a still-held** booking -> **release**
     the hold (customer was never charged, no refund needed);
   - a **captured** booking later cancelled -> **refund** + the commission is voided.
   - Auto-confirm clinics capture immediately after the hold.
4. `BookingPayment` tracks state: created -> held -> captured | released | refunded
   | failed. Resolution after 3DS is via `GET /payments/bookings/:id/status`
   (reads Mangopay). The webhook is a defensive backstop.

**Hold validity:** a Mangopay pre-auth lasts ~7 days, so the clinic must confirm
within that window; otherwise the hold expires and the customer is asked to pay at
confirmation. (The visit itself can be weeks out — the 7 days is only the
booking->confirmation gap.)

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
