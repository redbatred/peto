import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { prisma } from '@/prisma/client';

const router = Router();
router.use(requireAuth);

const tokenSchema = z.object({
  token: z.string().min(1),
  platform: z.enum(['ios', 'android']).optional(),
});

// Register / upsert push token
router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const { token, platform } = tokenSchema.parse(req.body);
    await prisma.pushToken.upsert({
      where:  { token },
      create: { token, userId: req.userId!, platform },
      update: { userId: req.userId!, platform },
    });
    res.status(204).send();
  } catch (err) { next(err); }
});

// Unregister push token on sign-out (best-effort)
router.post('/unregister', async (req: AuthedRequest, res, next) => {
  try {
    const { token } = tokenSchema.parse(req.body);
    await prisma.pushToken.deleteMany({
      where: { token, userId: req.userId! },
    });
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
