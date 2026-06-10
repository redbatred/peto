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

// ── Availability ─────────────────────────────────────────────────────────────

const availabilityQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
});

// GET /clinics/:id/availability?date=YYYY-MM-DD
// Returns only the busy time intervals for that clinic on that day so the
// booking UI can disable taken slots. No pet/customer data is exposed
// (anti-disintermediation safe).
router.get('/:id/availability', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { date } = availabilityQuery.parse(req.query);
    const dayStart = new Date(`${date}T00:00:00.000`);
    const dayEnd = new Date(`${date}T23:59:59.999`);

    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId: req.params.id,
        status:   { notIn: ['canceled', 'no_show'] },
        startsAt: { lte: dayEnd },
        endsAt:   { gte: dayStart },
      },
      select:  { startsAt: true, endsAt: true },
      orderBy: { startsAt: 'asc' },
    });

    res.json({ date, busy: appointments });
  } catch (err) { next(err); }
});

export default router;
