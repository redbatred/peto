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
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
