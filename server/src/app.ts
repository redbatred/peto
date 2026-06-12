import express from 'express';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import * as Sentry from '@sentry/node';
import { env } from '@/config/env';
import { errorHandler, notFound } from '@/middleware/error';
import api from '@/modules';

const isTest = env.NODE_ENV === 'test';

/** Builds the configured Express app (no port binding, no scheduler). */
export function createApp() {
  const app = express();

  // Behind nginx: trust the first proxy so req.ip / X-Forwarded-For work and
  // express-rate-limit can key on the real client IP.
  app.set('trust proxy', 1);

  app.use(helmet());
  // CORS_ORIGIN is a comma-separated allowlist ('*' allows any). We authenticate
  // with bearer tokens, never cookies, so credentialed CORS is unnecessary - and
  // it is actually invalid combined with a wildcard origin, which browsers reject.
  const corsOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
  const allowAnyOrigin = corsOrigins.includes('*');
  app.use(cors({ origin: allowAnyOrigin ? '*' : corsOrigins, credentials: false }));
  app.use(express.json({ limit: '1mb' }));
  if (!isTest) app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  // Rate limiting would interfere with a fast test suite.
  if (!isTest) {
    app.use(
      '/api',
      rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }),
    );
  }

  app.get('/health', (_req, res) => res.json({ ok: true }));

  // Serve uploaded files
  const uploadsDir = path.join(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  app.use('/api', api);

  app.use(notFound);
  // Report 5xx errors to Sentry before our own handler formats the response.
  // No-op when SENTRY_DSN is unset (init() didn't run). Skipped under test.
  if (!isTest && env.SENTRY_DSN) Sentry.setupExpressErrorHandler(app);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
