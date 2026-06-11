import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { waitlistService } from './waitlist.service';

const router = Router();

/** Public endpoint on a marketing page: keep the rate limit tight. */
const joinLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many attempts. Try again later.' },
});

const PHONE_RE = /^\+?[0-9][0-9\s\-()]{6,19}$/;

const joinSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    phone: z.string().trim().regex(PHONE_RE, 'Invalid phone number').optional(),
    kind: z.enum(['consumer', 'business']).default('consumer'),
    businessName: z.string().trim().min(2).max(120).optional(),
    locale: z.string().trim().max(8).default('sq'),
    // Honeypot: real users never fill this hidden field; bots do. Any value is
    // accepted by the schema so the handler can fake success silently.
    website: z.string().max(200).optional(),
  })
  .refine((v) => v.email || v.phone, { message: 'Email or phone is required' });

// POST /api/waitlist
router.post('/', joinLimiter, async (req, res, next) => {
  try {
    const input = joinSchema.parse(req.body);
    if (input.website) {
      // Bot tripped the honeypot: pretend success, store nothing.
      return res.status(201).json({ ok: true, alreadyJoined: false });
    }
    const phone = input.phone?.replace(/[\s\-()]/g, '');
    const { alreadyJoined } = await waitlistService.join(
      { email: input.email, phone, kind: input.kind, businessName: input.businessName, locale: input.locale },
      { ip: req.ip, userAgent: req.headers['user-agent'] },
    );
    res.status(alreadyJoined ? 200 : 201).json({ ok: true, alreadyJoined });
  } catch (err) {
    next(err);
  }
});

export default router;
