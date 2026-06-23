import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { localeFromRequest } from '@/utils/locale';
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

/** Start a hosted checkout; returns the URL the app opens for the customer. */
router.post('/bookings/:id/checkout', requireAuth, async (req: AuthedRequest, res, next) => {
  try { res.json(await paymentsService.createCheckout(req.userId!, req.params.id, localeFromRequest(req))); } catch (err) { next(err); }
});

/** Current payment status (refreshes from Mangopay while pending). */
router.get('/bookings/:id/status', requireAuth, async (req: AuthedRequest, res, next) => {
  try { res.json(await paymentsService.getStatus(req.userId!, req.params.id)); } catch (err) { next(err); }
});

export default router;
