import rateLimit from 'express-rate-limit';

/**
 * Throttles password-reset attempts per email (falling back to IP) to blunt
 * brute-forcing the short-lived reset code. Disabled under test so the suite can
 * exercise the flow freely. Reused by the consumer and business auth routes.
 */
export const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60_000, // 15 minutes
  limit: 6,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => String(req.body?.email ?? req.ip ?? 'anon').toLowerCase(),
  message: { error: 'Too many attempts. Please try again in a little while.' },
});

/**
 * Throttles sign-in attempts to blunt credential brute-forcing. The global
 * /api limiter (120/min) is far too loose for password guessing, so login
 * endpoints get a tighter per-email+IP cap. Successful logins are not counted,
 * so a legitimate user fat-fingering a password a few times is unaffected while
 * an attacker spraying one account (or one IP) is quickly stopped. Disabled
 * under test. Reused by the consumer and business auth routes.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000, // 15 minutes
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${String(req.body?.email ?? 'anon').toLowerCase()}|${req.ip ?? 'anon'}`,
  message: { error: 'Too many attempts. Please try again in a little while.' },
});

/**
 * Throttles email-verification code requests (which send an email) per user.
 * Runs after requireAuth, so req.userId is set. Disabled under test.
 */
export const emailVerifyLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => String((req as { userId?: string }).userId ?? req.ip ?? 'anon'),
  message: { error: 'Too many requests. Please try again in a little while.' },
});

/** Throttles verification-code GUESSES (the /confirm endpoint) per user. */
export const emailConfirmLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => String((req as { userId?: string }).userId ?? req.ip ?? 'anon'),
  message: { error: 'Too many attempts. Please try again in a little while.' },
});

/**
 * Throttles abuse reports so an authenticated user can't spam the moderation
 * queue. Keyed per account (falling back to IP). Disabled under test.
 */
export const reportLimiter = rateLimit({
  windowMs: 60 * 60_000, // 1 hour
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => {
    const r = req as { userId?: string; clinicId?: string };
    return String(r.userId ?? r.clinicId ?? req.ip ?? 'anon');
  },
  message: { error: 'Too many reports. Please try again later.' },
});
