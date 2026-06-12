// Sentry must be initialised before any other module is imported so its
// auto-instrumentation can patch http/express/etc. index.ts imports this file
// first, ahead of everything else. When SENTRY_DSN is unset (e.g. local dev,
// tests) this is a no-op and the app runs exactly as before.
import * as Sentry from '@sentry/node';
import { env } from '@/config/env';

if (env.SENTRY_DSN) {
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,
  });
}
