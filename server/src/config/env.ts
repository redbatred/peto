import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),
  CORS_ORIGIN: z.string().default('*'),

  // Google Sign-In - optional. An ID token's `aud` must match one of the
  // client IDs that requested it (web / iOS / Android), so we verify against
  // all that are configured. Leave unset to disable Google sign-in.
  GOOGLE_WEB_CLIENT_ID: z.string().optional(),
  GOOGLE_IOS_CLIENT_ID: z.string().optional(),
  GOOGLE_ANDROID_CLIENT_ID: z.string().optional(),

  // Admin panel - optional. Signed with its own secret (never the app's) so a
  // leaked app token can never reach admin routes. Admin login is disabled
  // entirely when the secret is unset.
  ADMIN_JWT_SECRET: z.string().min(16).optional(),
  ADMIN_JWT_TTL: z.string().default('12h'),

  // Web Push (VAPID) for admin notifications - optional.
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:admin@peto.app'),

  // Sentry error monitoring - optional. Leave unset to disable reporting (the
  // app still runs; it just won't phone home). Set to your project DSN in prod.
  SENTRY_DSN: z.string().optional(),
  // Fraction of transactions traced for performance (0 disables tracing).
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0),

  // Transactional email (SMTP) - optional. Used for password-reset codes. When
  // SMTP_HOST is unset, emails are not sent (dev logs the body; prod logs only a
  // warning, never the code). Set these in prod to enable real password reset.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('Peto <no-reply@peto.app>'),

  // Payment provider for commission collection. 'none' until a merchant account
  // exists. 'bank_vpos' (BKT/Raiffeisen Virtual POS, bill the business) or
  // 'mangopay' (in-app collect + split) are wired once their keys are set.
  PAYMENT_PROVIDER: z.enum(['none', 'bank_vpos', 'mangopay']).default('none'),

  // Mangopay (Phase 2 in-app booking payments). In-app pay is only offered when
  // PAYMENT_PROVIDER=mangopay AND the client id + key are set; otherwise the app
  // shows pay-at-clinic only (nothing breaks). Base URL defaults to the sandbox.
  MANGOPAY_CLIENT_ID: z.string().optional(),
  MANGOPAY_API_KEY: z.string().optional(),
  MANGOPAY_BASE_URL: z.string().default('https://api.sandbox.mangopay.com'),
  // Peto's platform wallet (collects funds + the commission split). Required for
  // live payments; without it checkout reports unavailable.
  MANGOPAY_WALLET_ID: z.string().optional(),
  // Public origin used to build the hosted-checkout return URL (bounces back into
  // the app via the /open deep link). Defaults to the live site.
  PUBLIC_WEB_URL: z.string().default('https://petoo.duckdns.org'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
