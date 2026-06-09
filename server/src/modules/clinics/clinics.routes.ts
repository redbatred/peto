import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@/prisma/client';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const clinics = await prisma.clinic.findMany({ orderBy: { name: 'asc' } });
    res.json(clinics);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const clinic = await prisma.clinic.findUnique({
      where: { id: req.params.id },
      include: { services: { orderBy: { name: 'asc' } } },
    });
    if (!clinic) return res.status(404).json({ error: 'Clinic not found' });
    res.json(clinic);
  } catch (err) { next(err); }
});

// ── Reviews ──────────────────────────────────────────────────────────────────

const reviewSchema = z.object({
  rating:  z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

// GET /clinics/:id/reviews
router.get('/:id/reviews', async (req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      where:   { clinicId: req.params.id },
      include: { user: { select: { id: true, fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(reviews);
  } catch (err) { next(err); }
});

// POST /clinics/:id/reviews  (auth required)
router.post('/:id/reviews', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const clinic = await prisma.clinic.findUnique({ where: { id: req.params.id } });
    if (!clinic) return res.status(404).json({ error: 'Clinic not found' });

    const { rating, comment } = reviewSchema.parse(req.body);

    // Upsert so a user can update their review
    const review = await prisma.review.upsert({
      where:  { clinicId_userId: { clinicId: req.params.id, userId: req.userId! } },
      create: { clinicId: req.params.id, userId: req.userId!, rating, comment },
      update: { rating, comment },
      include: { user: { select: { id: true, fullName: true, avatarUrl: true } } },
    });

    // Recalculate aggregate
    const agg = await prisma.review.aggregate({
      where:   { clinicId: req.params.id },
      _avg:    { rating: true },
      _count:  { id: true },
    });
    await prisma.clinic.update({
      where: { id: req.params.id },
      data: {
        rating:      agg._avg.rating ?? 0,
        reviewCount: agg._count.id,
      },
    });

    res.status(201).json(review);
  } catch (err) { next(err); }
});

export default router;
