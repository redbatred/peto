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
