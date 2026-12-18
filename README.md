# Peto

![Three screens from the Peto app: the home dashboard with two pets and an upcoming vet visit, a dog's pet passport open on its vaccine history, and the last step of booking a vet appointment with a date and time picked](docs/media/app-screens.jpg)

Peto is a pet-care app built for Albania and available in 12 languages. Pet owners keep each pet's profile, passport, vaccines, medical records and documents in one place. They book vet and grooming visits, get reminders before anything is due, message clinics and order food and supplies from local shops. Vet clinics, groomers and pet shops run their side from the same app. They confirm bookings, manage their services and products, answer messages and track what they owe the platform. Behind the mobile app sit an Express and PostgreSQL API that pushes changes to every open device over Socket.IO, a React admin panel for running the platform, and a static landing page.

## Features

- **Pets and health records.** Profiles for dogs, cats, birds, rabbits and other pets, with breed, birth date, weight and microchip number. Each pet gets a passport that can be shared, a vaccine list with due dates and status, medical records, uploaded documents, and reminders for medication, vaccines, grooming and appointments.
- **Booking.** A four-step flow: pet, service, clinic, then date and time. The server rejects times in the past and a second booking for the same pet at an overlapping time. Owners can add notes, reschedule or cancel, and the clinic sees each change as it happens.
- **Discover.** Search vets, groomers and pet shops by name or city, filter by category, sort by distance from you, and save favourites. Only customers with a completed visit can leave a review. A clinic's exact position and its phone, email and website are shown only to customers who have booked with it. Everyone else sees an approximate location.
- **Shop.** Businesses list food, supplies and pets. Owners fill a cart, choose pickup or delivery to a saved address, and follow the order as it moves from confirmed to preparing, then ready or out for delivery, then fulfilled. Only buyers with a fulfilled order can review a product.
- **Chat.** Owners and businesses message each other with photos, videos, voice notes, files and locations. Messages support replies, reactions, edits, delete for everyone, forwarding and stars, with delivery and read receipts, typing indicators and online status. Videos are transcoded on the server so they stream quickly. Conversations can be blocked and users reported.
- **Notifications.** Push notifications, with reply and mark-as-read actions on chat messages, plus an in-app inbox. A daily job sends day-before alerts for reminders and confirmed appointments, and appointments also get an email. An hourly job moves past appointments to "awaiting outcome" so the clinic records whether the visit happened.
- **Business side.** A business signs up to offer services, to run a store, or both. It gets a dashboard with today's schedule and revenue, and a bookings list where it can confirm, decline, complete or mark a no-show. It also manages customers and their pets, services with photos and videos, opening hours and a map pin, shop listings and orders. An earnings screen shows the commission on completed bookings and the monthly statements.
- **Accounts.** Email and password with email verification and reset codes, optional Google sign-in, and a guest mode for browsing. One sign-in screen serves both owners and businesses.
- **Languages and themes.** English, Albanian, Italian and nine more languages. Verification and reset emails go out in the app's language. Light, dark and system themes.
- **Admin panel.** A separate web app for running the platform. It has overview metrics, trends and leaderboards, a live activity feed, users, businesses and bookings, moderation reports, commission statements, an audit log, the landing-page waitlist and app-wide settings. It installs as a PWA and can send web push alerts. Admin accounts can only be created from the command line.
- **Card payments (off by default).** Bookings can be paid by card through Mangopay. When the customer pays by card, the amount is held, then captured when the clinic confirms or released if it declines. Until the keys are set, the app offers payment at the clinic only.

## Stack

- **App:** Expo SDK 55, React Native 0.83, React 19 and TypeScript, with expo-router for file-based routes, TanStack Query, Zustand, i18next and Reanimated. Maps use MapLibre with OpenFreeMap tiles, and address search uses Photon, so neither needs an API key. Builds and over-the-air updates go through EAS.
- **API:** Node.js, Express, Prisma and PostgreSQL, with Socket.IO, Zod, JSON Web Tokens and bcrypt. Uploads go through Multer and ffmpeg. node-cron runs the scheduled jobs, Nodemailer sends email, and pushes go out through Expo and Web Push. Helmet and express-rate-limit guard the endpoints. Sentry reporting is optional on both the app and the API.
- **Admin panel:** React 18, Vite and React Router.
- **Landing page:** one static HTML page with its own translations and a waitlist form.
- **Tests and CI:** Vitest. The app has 34 unit tests for slot availability, appointment statuses, booking types, clinic filters and the API client. The server has 81 integration tests that run the Express app through Supertest against a real Postgres schema. GitHub Actions type-checks and tests both on every push to main and every pull request.
- **Hosting:** the API, admin panel and landing page run behind nginx on a Linux server, deployed with the scripts in `deploy/`.

## How it's built

```
src/                 Expo app for pet owners and businesses
  app/               expo-router routes: (tabs) for owners, (business) for businesses
  features/          one folder per domain: pets, passport, bookAppointment, chat, storefront, business, ...
  components/        shared UI: buttons, cards, inputs, layout, navigation, modals
  lib/               API client, realtime socket, notifications, maps, payments
  store/             Zustand stores and React contexts
  i18n/locales/      12 locale files
server/
  prisma/            schema (37 models) and migrations
  src/modules/       one router and service per domain: appointments, chat, orders, payments, ...
  src/realtime/      Socket.IO server
  src/scheduler.ts   daily and hourly jobs
admin/               admin panel (React, Vite)
landing/             static landing page
deploy/              deploy scripts, nginx config and deployment notes
```

- **One app, two audiences.** Owners and businesses install the same app. Sign-in posts to one endpoint, which tries an owner login, then a business login, and says which kind of account it found. The app keeps each session in its own store and opens the `(tabs)` or `(business)` route group.
- **State machines on the server.** Appointment statuses and their allowed transitions live in one module, `appointments/lifecycle.ts`. The owner routes, the business routes, the availability endpoint and the scheduler all import it, so they can't drift apart. Orders follow the same pattern in `orders/orderFlow.ts`.
- **Real time.** Socket.IO authenticates the handshake with the same access token as the REST API. Each connection joins a room for its user or its clinic, so a new booking, order or message reaches every device on that account. Typing and online status use the same socket, and the admin panel subscribes to a feed of platform activity.
- **Checks stay on the server.** Request bodies are validated with Zod. Contact details and exact coordinates never leave the server until the customer has a booking, and reviews need a completed visit or a fulfilled order.
- **Sessions.** Access tokens are short-lived, and the API client refreshes one silently and retries the request once. Each account has a token version, so raising it from the admin panel signs that account out on every device. Admin tokens use a separate secret.
- **Offline handling.** TanStack Query pauses requests while the device is offline and refetches when the connection returns. A failed network call becomes a retryable error instead of an empty screen.
- **Tests against a real database.** The server suite migrates a separate `peto_test` schema before the run and truncates every table between tests.

## Run locally

You need Node 22 and PostgreSQL.

```bash
# API on http://localhost:4000
cd server
cp .env.example .env        # point DATABASE_URL at your Postgres
npm ci
npx prisma migrate deploy
npm run prisma:seed         # two sample clinics with services
npm run dev

# App, in a second terminal at the repo root
npm ci
npx expo start --web
```

Create an account in the app, add a pet and book one of the sample clinics. To try the business side, register a business from the sign-in screen, add a service, and book it from the owner account. `./start.sh` does all of the above in one step: it prepares and seeds the database, waits for the API and starts Expo.

The web build covers the owner and business flows. Maps and push notifications need a native build (`npx expo run:ios`, `npx expo run:android` or EAS). Android builds read their Firebase Cloud Messaging settings from `google-services.json`, which is not in the repo. Create a Firebase project, add an Android app with the package name `com.peto.app`, download its `google-services.json` and put it next to `app.json`.

Email, Google sign-in, Sentry, card payments and web push stay off until their keys are set. `server/src/config/env.ts` lists every setting.

```bash
npm test                    # app unit tests
cd server && npm test       # server tests; uses its own peto_test schema in DATABASE_URL's database
```

For the admin panel, add `ADMIN_JWT_SECRET` (16 or more characters) to `server/.env` and create an account with `ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=... npx tsx scripts/create-admin.ts` in `server/`. Then run `npm ci && npm run dev` in `admin/` and open http://localhost:5180/admin/.

## Website

The landing page and its waitlist are live at https://petoo.duckdns.org/?lang=en.

## Licence

Copyright © 2026 Redjon Mezani. All rights reserved. The source is published so it can be read and evaluated. See [LICENSE](LICENSE).
