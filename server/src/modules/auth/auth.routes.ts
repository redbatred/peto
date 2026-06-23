import { Router } from 'express';
import { z } from 'zod';
import { loginLimiter, passwordResetLimiter, emailVerifyLimiter, emailConfirmLimiter } from '@/middleware/rateLimiters';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { localeFromRequest } from '@/utils/locale';
import { authService } from './auth.service';
import { businessService } from '@/modules/business/business.service';
import { HttpError } from '@/middleware/error';
import { isGoogleConfigured } from '@/utils/google';
import {
  forgotPasswordSchema,
  googleSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schemas';

const router = Router();

/**
 * Unified sign-in for both pet owners and businesses. One screen, one endpoint:
 * we try a consumer login first (the common case) and fall back to a business
 * login, returning a `type` discriminator so the app can route to the right
 * home. Account emails are unique within each table, so at most one matches.
 */
router.post('/signin', loginLimiter, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    try {
      const result = await authService.login(data);
      res.json({ type: 'user', ...result });
    } catch (consumerErr) {
      if (!(consumerErr instanceof HttpError)) throw consumerErr;
      try {
        const result = await businessService.login(data);
        res.json({ type: 'business', ...result });
      } catch (businessErr) {
        if (!(businessErr instanceof HttpError)) throw businessErr;
        // Neither table matched: surface the consumer-side error, which carries
        // the more helpful message (Invalid credentials, or the Google hint).
        throw consumerErr;
      }
    }
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const result = await authService.register(data, localeFromRequest(req));
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const result = await authService.login(data);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    res.json(await authService.refresh(refreshToken));
  } catch (err) {
    next(err);
  }
});

router.post('/google', async (req, res, next) => {
  try {
    const { idToken } = googleSchema.parse(req.body);
    const result = await authService.loginWithGoogle(idToken);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', passwordResetLimiter, async (req, res, next) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const result = await authService.requestPasswordReset(email, localeFromRequest(req));
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', passwordResetLimiter, async (req, res, next) => {
  try {
    const { email, code, password } = resetPasswordSchema.parse(req.body);
    await authService.resetPassword(email, code, password);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Email verification (authed) ───────────────────────────────────────────────

const verifyEmailSchema = z.object({ code: z.string().min(4).max(8) });

// Request (or re-send) a verification code to the signed-in user's email.
router.post('/verify-email/request', requireAuth, emailVerifyLimiter, async (req: AuthedRequest, res, next) => {
  try {
    const result = await authService.requestEmailVerification(req.userId!, localeFromRequest(req));
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

// Confirm a verification code.
router.post('/verify-email/confirm', requireAuth, emailConfirmLimiter, async (req: AuthedRequest, res, next) => {
  try {
    const { code } = verifyEmailSchema.parse(req.body);
    await authService.confirmEmailVerification(req.userId!, code, localeFromRequest(req));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Lets the client know whether to show the Google button at all.
router.get('/providers', (_req, res) => {
  res.json({ google: isGoogleConfigured });
});

export default router;
