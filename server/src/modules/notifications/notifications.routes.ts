import { Router } from 'express';
import { prisma } from '@/prisma/client';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';

const router = Router();

// GET /notifications — the signed-in user's inbox (newest first) + unread count.
router.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({ where: { userId: req.userId! }, orderBy: { createdAt: 'desc' }, take: 60 }),
      prisma.notification.count({ where: { userId: req.userId!, readAt: null } }),
    ]);
    res.json({ items, unread });
  } catch (err) { next(err); }
});

// POST /notifications/read-all — mark everything read.
router.post('/read-all', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    await prisma.notification.updateMany({ where: { userId: req.userId!, readAt: null }, data: { readAt: new Date() } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
