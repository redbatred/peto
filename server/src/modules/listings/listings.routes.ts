import { Router } from 'express';
import { prisma } from '@/prisma/client';

const router = Router();

const TYPES = ['food', 'item', 'pet'];

// GET /listings?type=food&q=  — public marketplace browse across all stores.
// Returns available products + the store they belong to (tap -> shop).
router.get('/', async (req, res, next) => {
  try {
    const typeParam = typeof req.query.type === 'string' && TYPES.includes(req.query.type) ? req.query.type : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const listings = await prisma.listing.findMany({
      where: {
        available: true,
        ...(typeParam ? { type: typeParam } : {}),
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 80,
      include: { clinic: { select: { id: true, name: true, imageUrl: true, city: true } } },
    });
    res.json(listings);
  } catch (err) { next(err); }
});

export default router;
