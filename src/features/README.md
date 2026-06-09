# Peto frontend modules

Feature folders are organized by domain:

- `auth` — sign in / sign up / forgot password
- `home` — dashboard (built)
- `pets` — My Pets list, Pet Profile
- `passport` — Pet Passport view & edit
- `appointments` — list, detail
- `booking` — vet & grooming booking flows
- `records` — medical records
- `vaccines` — vaccine tracker
- `reminders` — reminders list
- `settings` — profile + preferences

Each feature owns its screens, hooks, and feature-local components.
Cross-feature primitives belong in `src/components`.
