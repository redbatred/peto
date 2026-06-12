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
