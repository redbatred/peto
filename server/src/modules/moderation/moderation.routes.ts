import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { reportLimiter } from '@/middleware/rateLimiters';
import { moderationService, reportSchema } from './moderation.service';

const router = Router();

// A pet owner reports objectionable content or a person.
router.post('/reports', requireAuth, reportLimiter, async (req: AuthedRequest, res, next) => {
  try {
    const input = reportSchema.parse(req.body);
    const report = await moderationService.createReport('user', req.userId!, input);
    res.status(201).json(report);
  } catch (err) { next(err); }
});

export default router;
