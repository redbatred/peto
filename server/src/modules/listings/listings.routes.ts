import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@/prisma/client';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';

const router = Router();

const TYPES = ['food', 'item', 'pet'];
const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() });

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

// GET /listings/:id — a single product (for the detail screen), with its store.
router.get('/:id', async (req, res, next) => {
  try {
    const listing = await prisma.listing.findUnique({
      where: { id: req.params.id },
      include: { clinic: { select: { id: true, name: true, imageUrl: true, city: true } } },
    });
    if (!listing) return res.status(404).json({ error: 'Product not found' });
    res.json(listing);
  } catch (err) { next(err); }
});

// GET /listings/:id/reviews — public list of a product's reviews.
router.get('/:id/reviews', async (req, res, next) => {
  try {
    const reviews = await prisma.productReview.findMany({
      where:   { listingId: req.params.id },
      include: { user: { select: { id: true, fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(reviews);
  } catch (err) { next(err); }
});

// POST /listings/:id/reviews — rate a product (auth required).
router.post('/:id/reviews', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const listing = await prisma.listing.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!listing) return res.status(404).json({ error: 'Product not found' });

    // Only buyers with a FULFILLED order containing this product may review.
    const orders = await prisma.order.findMany({ where: { userId: req.userId!, status: 'fulfilled' }, select: { items: true } });
    const bought = orders.some((o) => Array.isArray(o.items) && (o.items as Array<{ listingId?: string }>).some((it) => it?.listingId === req.params.id));
    if (!bought) return res.status(403).json({ error: 'You can review a product only after a fulfilled order.' });

    const { rating, comment } = reviewSchema.parse(req.body);
    const review = await prisma.productReview.upsert({
      where:  { listingId_userId: { listingId: req.params.id, userId: req.userId! } },
      create: { listingId: req.params.id, userId: req.userId!, rating, comment },
      update: { rating, comment },
      include: { user: { select: { id: true, fullName: true, avatarUrl: true } } },
    });

    // Recompute the product's denormalized rating + count.
    const agg = await prisma.productReview.aggregate({ where: { listingId: req.params.id }, _avg: { rating: true }, _count: { id: true } });
    await prisma.listing.update({ where: { id: req.params.id }, data: { rating: agg._avg.rating ?? 0, reviewCount: agg._count.id } });

    res.status(201).json(review);
  } catch (err) { next(err); }
});

export default router;
