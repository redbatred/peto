import { randomUUID } from 'crypto';
import { Router } from 'express';
import { differenceInDays } from 'date-fns';
import { prisma } from '@/prisma/client';
import { requireBusinessAuth, type BusinessAuthedRequest } from '@/middleware/businessAuth';
import { imageUpload, mediaUpload, mediaUploadResponse, fileUpload, fileUploadResponse } from '@/modules/uploads/uploads.routes';
import { businessService } from './business.service';
import { appointmentsService } from '@/modules/appointments/appointments.service';
import { passwordResetLimiter } from '@/middleware/rateLimiters';
import { hashPassword } from '@/utils/password';
import { audit } from '@/utils/audit';
import { notifyUser } from '@/utils/notify';
import { emitToUser } from '@/realtime/io';
import { RT } from '@/realtime/events';
import {
  BusinessRegisterSchema,
  BusinessLoginSchema,
  BusinessForgotPasswordSchema,
  BusinessResetPasswordSchema,
  CreateBookingSchema,
  UpdateProfileSchema,
  UpsertServiceSchema,
} from './business.schemas';

type CustomerStatus = 'vip' | 'new' | 'active' | 'follow_up' | 'inactive';

function computeStatus(
  totalBookings: number,
  firstBookingAt: string,
  lastBooking: string,
  nextBookingAt: string | null,
): CustomerStatus {
  const now = new Date();
  if (totalBookings >= 8) return 'vip';
  if (differenceInDays(now, new Date(firstBookingAt)) <= 30) return 'new';
  const daysSinceLast = differenceInDays(now, new Date(lastBooking));
  if (!nextBookingAt && daysSinceLast > 90) return 'inactive';
  if (!nextBookingAt && daysSinceLast > 30) return 'follow_up';
  return 'active';
}

const router = Router();

// ── Auth ──────────────────────────────────────────────────────────────────────

router.post('/auth/signup', async (req, res, next) => {
  try {
    const input = BusinessRegisterSchema.parse(req.body);
    const result = await businessService.register(input);
    res.status(201).json(result);
  } catch (err) { next(err); }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const input = BusinessLoginSchema.parse(req.body);
    const result = await businessService.login(input);
    res.json(result);
  } catch (err) { next(err); }
});

router.post('/auth/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body as { refreshToken?: string };
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken required' });
    res.json(await businessService.refresh(refreshToken));
  } catch (err) { next(err); }
});

router.post('/auth/forgot-password', passwordResetLimiter, async (req, res, next) => {
  try {
    const { email } = BusinessForgotPasswordSchema.parse(req.body);
    const result = await businessService.requestPasswordReset(email);
    res.json({ ok: true, ...result });
  } catch (err) { next(err); }
});

router.post('/auth/reset-password', passwordResetLimiter, async (req, res, next) => {
  try {
    const { email, code, password } = BusinessResetPasswordSchema.parse(req.body);
    await businessService.resetPassword(email, code, password);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Profile ───────────────────────────────────────────────────────────────────

router.get('/profile', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const clinic = await prisma.clinic.findUnique({
      where:   { id: req.clinicId! },
      include: { services: { orderBy: { name: 'asc' } } },
    });
    if (!clinic) return res.status(404).json({ error: 'Not found' });
    res.json(clinic);
  } catch (err) { next(err); }
});

// Clinic photo upload (business-authed). Mirrors the consumer /uploads routes
// but behind business auth so a clinic can change its own profile picture.
router.post(
  '/uploads/clinic-photo',
  requireBusinessAuth,
  imageUpload.single('photo'),
  (req: BusinessAuthedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }
    res.json({ url: `/uploads/${req.file.filename}` });
  },
);

// Chat / gallery media (image or video) for the business side.
router.post(
  '/uploads/chat-media',
  requireBusinessAuth,
  mediaUpload.single('file'),
  async (req: BusinessAuthedRequest, res, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded' });
        return;
      }
      res.json(await mediaUploadResponse(req.file.filename, req.file.mimetype));
    } catch (err) { next(err); }
  },
);

// Chat document/file attachment for the business side.
router.post(
  '/uploads/chat-file',
  requireBusinessAuth,
  fileUpload.single('file'),
  (req: BusinessAuthedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }
    res.json(fileUploadResponse(req.file));
  },
);

router.patch('/profile', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const data = UpdateProfileSchema.parse(req.body);
    const clinic = await prisma.clinic.update({ where: { id: req.clinicId! }, data });
    res.json(clinic);
  } catch (err) { next(err); }
});

router.delete('/account', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    await businessService.deleteAccount(req.clinicId!);
    void audit({ actorType: 'business', actorId: req.businessUserId, action: 'account.delete', targetType: 'clinic', targetId: req.clinicId, ip: req.ip });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ── Services ──────────────────────────────────────────────────────────────────

router.get('/services', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const services = await prisma.service.findMany({
      where: { clinicId: req.clinicId! },
      orderBy: { name: 'asc' },
    });
    res.json(services);
  } catch (err) { next(err); }
});

router.post('/services', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const data = UpsertServiceSchema.parse(req.body);
    const service = await prisma.service.create({ data: { ...data, clinicId: req.clinicId! } });
    res.status(201).json(service);
  } catch (err) { next(err); }
});

router.patch('/services/:id', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const existing = await prisma.service.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! },
    });
    if (!existing) return res.status(404).json({ error: 'Service not found' });
    const data = UpsertServiceSchema.partial().parse(req.body);
    const service = await prisma.service.update({ where: { id: req.params.id }, data });
    res.json(service);
  } catch (err) { next(err); }
});

router.delete('/services/:id', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const existing = await prisma.service.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! },
    });
    if (!existing) return res.status(404).json({ error: 'Service not found' });
    await prisma.service.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ── Bookings ──────────────────────────────────────────────────────────────────

router.get('/bookings', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { status } = req.query as { status?: string };
    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId: req.clinicId!,
        ...(status ? { status } : {}),
      },
      include: {
        service: true,
        pet: {
          select: {
            id: true,
            name: true,
            species: true,
            breed: true,
            birthDate: true,
            photoUrl: true,
            owner: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
      },
      orderBy: { startsAt: 'desc' },
    });
    res.json(appointments);
  } catch (err) { next(err); }
});

// Create a booking on behalf of a customer (walk-in / phone booking).
router.post('/bookings', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const input = CreateBookingSchema.parse(req.body);

    // Service must belong to this clinic.
    const service = await prisma.service.findFirst({
      where: { id: input.serviceId, clinicId: req.clinicId! },
    });
    if (!service) return res.status(404).json({ error: 'Service not found' });

    // Pet must exist (it's the customer's pet).
    const pet = await prisma.pet.findUnique({
      where:  { id: input.petId },
      select: { id: true, name: true, ownerId: true },
    });
    if (!pet) return res.status(404).json({ error: 'Pet not found' });

    const startsAt = new Date(input.startsAt);
    const endsAt   = new Date(startsAt.getTime() + service.durationMin * 60_000);

    appointmentsService.assertFutureBooking(startsAt);
    await appointmentsService.assertPetAvailable(input.petId, startsAt, endsAt);

    const booking = await prisma.appointment.create({
      data: {
        petId:     input.petId,
        clinicId:  req.clinicId!,
        serviceId: input.serviceId,
        type:      input.type,
        status:    'upcoming',
        startsAt,
        endsAt,
        notes:     input.notes,
      },
      include: {
        service: true,
        pet: {
          select: {
            id: true, name: true, species: true, breed: true, birthDate: true, photoUrl: true,
            owner: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
      },
    });

    // Notify the pet owner that the clinic booked an appointment for them.
    void notifyUser(
      pet.ownerId,
      'New appointment',
      `Your "${service.name}" appointment for ${pet.name} has been scheduled.`,
      { screen: 'appointment', appointmentId: booking.id },
    );

    // Live-refresh the owner's appointments.
    emitToUser(pet.ownerId, RT.bookingNew, { appointmentId: booking.id });

    res.status(201).json(booking);
  } catch (err) { next(err); }
});

router.patch('/bookings/:id/status', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { status } = req.body as { status: string };
    const VALID = ['upcoming', 'completed', 'canceled', 'no_show'];
    if (!VALID.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    const existing = await prisma.appointment.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! },
    });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });
    const updated = await prisma.appointment.update({
      where: { id: req.params.id },
      data:  { status },
      include: {
        service: true,
        pet: {
          select: {
            id: true, name: true, species: true, breed: true, birthDate: true, photoUrl: true,
            owner: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
      },
    });

    // Notify the pet owner of the status change (best-effort).
    if (status !== existing.status) {
      const labels: Record<string, string> = {
        upcoming:  'is confirmed',
        completed: 'was completed',
        canceled:  'was cancelled',
        no_show:   'was marked as a no-show',
      };
      void notifyUser(
        updated.pet.owner.id,
        'Appointment update',
        `Your "${updated.service.name}" appointment for ${updated.pet.name} ${labels[status] ?? 'was updated'}.`,
        { screen: 'appointment', appointmentId: updated.id },
      );

      // Live-refresh the owner's appointments.
      emitToUser(updated.pet.owner.id, RT.bookingUpdated, { appointmentId: updated.id });
    }

    res.json(updated);
  } catch (err) { next(err); }
});

// ── Pets ──────────────────────────────────────────────────────────────────────

router.get('/pets', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const now = new Date();

    // All appointments for this clinic, ordered so we can derive last/next
    const appts = await prisma.appointment.findMany({
      where:   { clinicId: req.clinicId! },
      select: {
        id: true, startsAt: true, status: true,
        pet: {
          select: {
            id: true, name: true, species: true, breed: true,
            gender: true, birthDate: true, photoUrl: true,
            owner: { select: { id: true, fullName: true, avatarUrl: true } },
          },
        },
      },
      orderBy: { startsAt: 'desc' },
    });

    // Reviews by owners of these pets for this clinic (for avgRating)
    const ownerIds = [...new Set(appts.map((a) => a.pet.owner.id))];
    const reviews = await prisma.review.findMany({
      where: { clinicId: req.clinicId!, userId: { in: ownerIds } },
      select: { userId: true, rating: true },
    });
    const ratingsByOwner = new Map<string, number[]>();
    for (const r of reviews) {
      const arr = ratingsByOwner.get(r.userId) ?? [];
      arr.push(r.rating);
      ratingsByOwner.set(r.userId, arr);
    }

    // Group by petId
    const petMap = new Map<string, {
      pet: typeof appts[0]['pet'];
      totalBookings: number;
      lastBookingAt: Date | null;
      nextBookingAt: Date | null;
    }>();

    for (const appt of appts) {
      const entry = petMap.get(appt.pet.id);
      const isUpcoming = appt.status === 'upcoming' && appt.startsAt > now;
      if (!entry) {
        petMap.set(appt.pet.id, {
          pet: appt.pet,
          totalBookings: 1,
          lastBookingAt: appt.startsAt <= now ? appt.startsAt : null,
          nextBookingAt: isUpcoming ? appt.startsAt : null,
        });
      } else {
        entry.totalBookings++;
        if (appt.startsAt <= now && (!entry.lastBookingAt || appt.startsAt > entry.lastBookingAt)) {
          entry.lastBookingAt = appt.startsAt;
        }
        if (isUpcoming && (!entry.nextBookingAt || appt.startsAt < entry.nextBookingAt)) {
          entry.nextBookingAt = appt.startsAt;
        }
      }
    }

    const result = Array.from(petMap.values()).map(({ pet, totalBookings, lastBookingAt, nextBookingAt }) => {
      const ratings = ratingsByOwner.get(pet.owner.id) ?? [];
      const avgRating = ratings.length
        ? Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10
        : null;
      return {
        ...pet,
        birthDate: pet.birthDate?.toISOString() ?? null,
        totalBookings,
        lastBookingAt: lastBookingAt?.toISOString() ?? null,
        nextBookingAt: nextBookingAt?.toISOString() ?? null,
        avgRating,
        recordsUpToDate: true,
      };
    });

    res.json(result);
  } catch (err) { next(err); }
});

// ── Customers ─────────────────────────────────────────────────────────────────

router.get('/customers', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const now = new Date();

    const [rows, upcomingRows] = await Promise.all([
      prisma.appointment.findMany({
        where:   { clinicId: req.clinicId! },
        select: {
          startsAt: true,
          pet: {
            select: {
              id: true, name: true, species: true, photoUrl: true,
              owner: { select: { id: true, fullName: true, email: true, phone: true } },
            },
          },
        },
        orderBy: { startsAt: 'desc' },
      }),
      prisma.appointment.findMany({
        where:   { clinicId: req.clinicId!, startsAt: { gt: now } },
        select: {
          startsAt: true,
          pet: { select: { owner: { select: { id: true } } } },
        },
        orderBy: { startsAt: 'asc' },
      }),
    ]);

    // Build nextBookingAt per owner (earliest upcoming)
    const nextByOwner = new Map<string, string>();
    for (const a of upcomingRows) {
      const ownerId = a.pet.owner.id;
      if (!nextByOwner.has(ownerId)) nextByOwner.set(ownerId, a.startsAt.toISOString());
    }

    const ownerMap = new Map<string, {
      owner: { id: string; fullName: string; email: string; phone: string | null };
      pets: Map<string, { id: string; name: string; species: string; photoUrl: string | null }>;
      lastBooking: string;
      firstBooking: string;
      totalBookings: number;
    }>();

    for (const row of rows) {
      const { owner, ...pet } = row.pet;
      const iso = row.startsAt.toISOString();
      const entry = ownerMap.get(owner.id);
      if (!entry) {
        ownerMap.set(owner.id, {
          owner,
          pets: new Map([[pet.id, pet]]),
          lastBooking:   iso,
          firstBooking:  iso,
          totalBookings: 1,
        });
      } else {
        entry.pets.set(pet.id, pet);
        entry.totalBookings++;
        if (iso < entry.firstBooking) entry.firstBooking = iso;
      }
    }

    const customers = Array.from(ownerMap.values()).map(
      ({ owner, pets, lastBooking, firstBooking, totalBookings }) => {
        const nextBookingAt = nextByOwner.get(owner.id) ?? null;
        const loyaltyPoints = totalBookings * 250;
        const status = computeStatus(totalBookings, firstBooking, lastBooking, nextBookingAt);
        return {
          ...owner,
          pets: Array.from(pets.values()),
          lastBooking,
          firstBookingAt: firstBooking,
          totalBookings,
          nextBookingAt,
          loyaltyPoints,
          status,
        };
      },
    );

    res.json(customers);
  } catch (err) { next(err); }
});

router.post('/customers', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { fullName, email, phone } = req.body as {
      fullName?: string; email?: string; phone?: string;
    };
    if (!fullName?.trim() || !email?.trim()) {
      return res.status(400).json({ error: 'fullName and email are required' });
    }
    const existing = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (existing) return res.status(409).json({ error: 'A user with this email already exists' });

    const passwordHash = await hashPassword(randomUUID());
    const user = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email:    email.trim().toLowerCase(),
        passwordHash,
        phone:    phone?.trim() ?? null,
      },
    });

    res.status(201).json({
      id:            user.id,
      fullName:      user.fullName,
      email:         user.email,
      phone:         user.phone ?? undefined,
      pets:          [],
      lastBooking:   user.createdAt.toISOString(),
      firstBookingAt: user.createdAt.toISOString(),
      totalBookings: 0,
      nextBookingAt: null,
      loyaltyPoints: 0,
      status:        'new' as CustomerStatus,
    });
  } catch (err) { next(err); }
});

// ── Push token ────────────────────────────────────────────────────────────────

router.post('/push-token', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { token } = req.body as { token?: string };
    if (!token) return res.status(400).json({ error: 'token required' });
    await prisma.businessUser.update({
      where: { id: req.businessUserId! },
      data:  { pushToken: token },
    });
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
