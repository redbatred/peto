import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@/prisma/client';
import { requireAuth, optionalAuth, type AuthedRequest } from '@/middleware/auth';
import { BLOCKING_STATUSES } from '@/modules/appointments/lifecycle';

const router = Router();

/** The set of clinic ids this user has favorited (empty when signed out). */
async function favoriteIdSet(userId?: string): Promise<Set<string>> {
  if (!userId) return new Set();
  const favs = await prisma.favorite.findMany({ where: { userId }, select: { clinicId: true } });
  return new Set(favs.map((f) => f.clinicId));
}

/** Great-circle distance between two lat/lng points, in kilometres. */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const listQuery = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(20_000).optional(),
  sort: z.enum(['name', 'rating', 'reviews', 'distance']).optional(),
});

// GET /clinics  (optionally ?lat=&lng=&radiusKm=&sort=distance for "Near Me")
// Distance is computed server-side and only `distanceKm` is returned: raw
// coordinates stay hidden so they can't be reversed into the gated address.
router.get('/', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { lat, lng, radiusKm, sort } = listQuery.parse(req.query);
    const hasLoc = lat != null && lng != null;

    const clinics = await prisma.clinic.findMany({ orderBy: { name: 'asc' } });
    const favSet = await favoriteIdSet(req.userId);

    // Approximate (rounded ~110m) coords so the discovery map can show roughly
    // where a clinic is, WITHOUT revealing the exact address the booking gate
    // protects. Raw lat/lng are still never returned.
    const approx = (v: number) => Math.round(v * 1000) / 1000;
    let result = clinics.map(({ latitude, longitude, ...rest }) => {
      const distanceKm =
        hasLoc && latitude != null && longitude != null
          ? Math.round(haversineKm(lat, lng, latitude, longitude) * 10) / 10
          : undefined;
      return {
        ...rest,
        hasLocation: latitude != null && longitude != null,
        approxLat: latitude != null ? approx(latitude) : undefined,
        approxLng: longitude != null ? approx(longitude) : undefined,
        distanceKm,
        isFavorite: favSet.has(rest.id),
      };
    });

    if (hasLoc && radiusKm != null) {
      result = result.filter((c) => c.distanceKm != null && c.distanceKm <= radiusKm);
    }

    const order = sort ?? (hasLoc ? 'distance' : 'name');
    result.sort((a, b) => {
      if (order === 'distance') {
        const da = a.distanceKm ?? Infinity;
        const db = b.distanceKm ?? Infinity;
        return da - db || a.name.localeCompare(b.name);
      }
      if (order === 'rating') return b.rating - a.rating || b.reviewCount - a.reviewCount;
      if (order === 'reviews') return b.reviewCount - a.reviewCount || b.rating - a.rating;
      return a.name.localeCompare(b.name);
    });

    res.json(result);
  } catch (err) { next(err); }
});

// ── Favorites (saved clinics) ────────────────────────────────────────────────
// Defined BEFORE `/:id` so "/favorites" isn't captured as a clinic id.

// GET /clinics/favorites - the signed-in user's saved clinics (same gated shape
// as the list; never exposes raw coords).
router.get('/favorites', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const favs = await prisma.favorite.findMany({
      where:   { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
      include: { clinic: true },
    });
    const approx = (v: number) => Math.round(v * 1000) / 1000;
    const result = favs.map(({ clinic }) => {
      const { latitude, longitude, ...rest } = clinic;
      return {
        ...rest,
        hasLocation: latitude != null && longitude != null,
        approxLat: latitude != null ? approx(latitude) : undefined,
        approxLng: longitude != null ? approx(longitude) : undefined,
        isFavorite: true,
      };
    });
    res.json(result);
  } catch (err) { next(err); }
});

// POST /clinics/:id/favorite - save a clinic (idempotent).
router.post('/:id/favorite', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const clinic = await prisma.clinic.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!clinic) return res.status(404).json({ error: 'Clinic not found' });
    await prisma.favorite.upsert({
      where:  { userId_clinicId: { userId: req.userId!, clinicId: req.params.id } },
      create: { userId: req.userId!, clinicId: req.params.id },
      update: {},
    });
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
});

// DELETE /clinics/:id/favorite - unsave (idempotent).
router.delete('/:id/favorite', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    await prisma.favorite.deleteMany({ where: { userId: req.userId!, clinicId: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

// GET /clinics/:id
// Public, but applies the same anti-disintermediation gating as the list:
// exact location and contact details (phone/email/website)
// are returned ONLY to a signed-in customer who has a (non-canceled) booking
// here. Everyone else gets approximate (~110m) coords + booleans so the UI can
// still render the area on a map and show "unlocks after booking" hints, without
// the raw values ever leaving the server.
router.get('/:id', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const clinic = await prisma.clinic.findUnique({
      where: { id: req.params.id },
      include: { services: { orderBy: { name: 'asc' } } },
    });
    if (!clinic) return res.status(404).json({ error: 'Clinic not found' });

    const hasBooking = req.userId
      ? (await prisma.appointment.findFirst({
          where: {
            clinicId: clinic.id,
            status: { not: 'canceled' },
            pet: { ownerId: req.userId },
          },
          select: { id: true },
        })) != null
      : false;

    const { latitude, longitude, phone, email, websiteUrl, ...rest } = clinic;
    const approx = (v: number) => Math.round(v * 1000) / 1000;
    const isFavorite = req.userId
      ? (await prisma.favorite.findUnique({
          where: { userId_clinicId: { userId: req.userId, clinicId: clinic.id } },
          select: { id: true },
        })) != null
      : false;

    if (hasBooking) {
      res.json({ ...clinic, hasLocation: latitude != null && longitude != null, hasPhone: phone != null, isFavorite });
      return;
    }

    res.json({
      ...rest,
      phone: null,
      email: null,
      websiteUrl: null,
      // Booleans so the UI can show "call/website unlocks after booking" hints.
      hasPhone: phone != null,
      hasWebsite: websiteUrl != null,
      hasLocation: latitude != null && longitude != null,
      approxLat: latitude != null ? approx(latitude) : undefined,
      approxLng: longitude != null ? approx(longitude) : undefined,
      isFavorite,
    });
  } catch (err) { next(err); }
});

// ── Reviews ──────────────────────────────────────────────────────────────────

const reviewSchema = z.object({
  rating:  z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

// GET /clinics/:id/listings  (public storefront: a store's available products)
router.get('/:id/listings', async (req, res, next) => {
  try {
    const listings = await prisma.listing.findMany({
      where:   { clinicId: req.params.id, available: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(listings);
  } catch (err) { next(err); }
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

    // Only customers who actually visited (a completed appointment) may review.
    const visited = await prisma.appointment.findFirst({
      where:  { clinicId: req.params.id, status: 'completed', pet: { ownerId: req.userId! } },
      select: { id: true },
    });
    if (!visited) {
      return res.status(403).json({ error: 'You can review a clinic only after a completed appointment.' });
    }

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
        status:   { in: BLOCKING_STATUSES },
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
