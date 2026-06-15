import { Router } from 'express';
import { requireBusinessAuth, type BusinessAuthedRequest } from '@/middleware/businessAuth';
import { reportLimiter } from '@/middleware/rateLimiters';
import { moderationService, reportSchema } from './moderation.service';

const router = Router();

// A business reports objectionable content or a customer.
router.post('/reports', requireBusinessAuth, reportLimiter, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const input = reportSchema.parse(req.body);
    const report = await moderationService.createReport('business', req.clinicId!, input);
    res.status(201).json(report);
  } catch (err) { next(err); }
});

export default router;
