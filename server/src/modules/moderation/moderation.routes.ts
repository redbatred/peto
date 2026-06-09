import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { moderationService, reportSchema } from './moderation.service';

const router = Router();

// A pet owner reports objectionable content or a person.
router.post('/reports', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const input = reportSchema.parse(req.body);
    const report = await moderationService.createReport('user', req.userId!, input);
    res.status(201).json(report);
  } catch (err) { next(err); }
});

export default router;
