import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { paymentsService } from './payments.service';

const router = Router();

/** Is in-app payment available at all (drives whether the UI offers it). */
router.get('/config', requireAuth, async (_req: AuthedRequest, res, next) => {
  try { res.json(paymentsService.config()); } catch (err) { next(err); }
});

/** Whether a specific booking can be paid in-app + its amount/status. */
router.get('/bookings/:id', requireAuth, async (req: AuthedRequest, res, next) => {
  try { res.json(await paymentsService.bookingInfo(req.userId!, req.params.id)); } catch (err) { next(err); }
});

/** Step 1: card registration (the app tokenizes the card with this). */
router.post('/bookings/:id/card-registration', requireAuth, async (req: AuthedRequest, res, next) => {
  try { res.json(await paymentsService.initCardRegistration(req.userId!, req.params.id)); } catch (err) { next(err); }
});

/** Step 2: place the hold (pre-authorization). Returns a 3DS URL if needed. */
const authorizeSchema = z.object({ registrationId: z.string().min(1), registrationData: z.string().min(1) });
router.post('/bookings/:id/authorize', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { registrationId, registrationData } = authorizeSchema.parse(req.body);
    res.json(await paymentsService.authorize(req.userId!, req.params.id, registrationId, registrationData));
  } catch (err) { next(err); }
});

/** Current payment status (resolves a pending hold / 3DS from Mangopay). */
router.get('/bookings/:id/status', requireAuth, async (req: AuthedRequest, res, next) => {
  try { res.json(await paymentsService.getStatus(req.userId!, req.params.id)); } catch (err) { next(err); }
});

export default router;
