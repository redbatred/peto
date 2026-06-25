import { randomUUID } from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { differenceInDays } from 'date-fns';
import { prisma } from '@/prisma/client';
import { requireBusinessAuth, type BusinessAuthedRequest } from '@/middleware/businessAuth';
import { imageUpload, mediaUpload, mediaUploadResponse, fileUpload, fileUploadResponse } from '@/modules/uploads/uploads.routes';
import { businessService } from './business.service';
import { appointmentsService } from '@/modules/appointments/appointments.service';
import {
  appointmentStatusSchema,
  assertTransition,
  type AppointmentStatus,
  type AppointmentEventType,
} from '@/modules/appointments/lifecycle';
import { loginLimiter, passwordResetLimiter, emailVerifyLimiter, emailConfirmLimiter } from '@/middleware/rateLimiters';
import { hashPassword } from '@/utils/password';
import { localeFromRequest, localeSchema } from '@/utils/locale';
import { emailBooking, type BookingEmailKind } from '@/utils/mailNotify';
import { commissionService } from '@/modules/commissions/commission.service';
import { paymentsService } from '@/modules/payments/payments.service';
import { ORDER_STATUSES } from '@/modules/orders/orderFlow';
import { restoreOrderStock } from '@/modules/orders/stock';
import { notifyOrderStatus, emailOrderReceipt } from '@/utils/orderNotify';
import { audit } from '@/utils/audit';
import { notifyUserBooking } from '@/utils/notify';
import { emitToUser } from '@/realtime/io';
import { RT } from '@/realtime/events';
import {
  BusinessRegisterSchema,
  BusinessLoginSchema,
  BusinessForgotPasswordSchema,
  BusinessResetPasswordSchema,
  CreateBookingSchema,
  RescheduleBookingSchema,
  UpdateProfileSchema,
  UpsertServiceSchema,
  UpsertListingSchema,
} from './business.schemas';

type CustomerStatus = 'vip' | 'new' | 'active' | 'follow_up' | 'inactive';

// Categorise by COMPLETED interactions (completed bookings + fulfilled orders):
// a first completion makes them "new", a second makes them "active" (returning),
// many makes them "vip"; dormant customers fall to follow_up / inactive.
function computeStatus(
  completedCount: number,
  lastInteraction: string,
  nextBookingAt: string | null,
): CustomerStatus {
  if (completedCount >= 8) return 'vip';
  const daysSinceLast = differenceInDays(new Date(), new Date(lastInteraction));
  if (!nextBookingAt && completedCount >= 1 && daysSinceLast > 90) return 'inactive';
  if (!nextBookingAt && completedCount >= 1 && daysSinceLast > 30) return 'follow_up';
  if (completedCount >= 2) return 'active';
  return 'new';
}

const router = Router();

// ── Auth ──────────────────────────────────────────────────────────────────────

router.post('/auth/signup', async (req, res, next) => {
  try {
    const input = BusinessRegisterSchema.parse(req.body);
    const result = await businessService.register(input, localeFromRequest(req));
    res.status(201).json(result);
  } catch (err) { next(err); }
});

router.post('/auth/login', loginLimiter, async (req, res, next) => {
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
    const result = await businessService.requestPasswordReset(email, localeFromRequest(req));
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

// ── Account parity: change password, email verification, notification prefs ────

const businessChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword:     z.string().min(8).max(72),
});
const businessVerifyEmailSchema = z.object({ code: z.string().min(4).max(8) });
const businessNotifyPrefsSchema = z.object({
  notifyMessages: z.boolean().optional(),
  notifyBookings: z.boolean().optional(),
});

router.patch('/me/password', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { currentPassword, newPassword } = businessChangePasswordSchema.parse(req.body);
    const tokens = await businessService.changePassword(req.businessUserId!, currentPassword, newPassword, localeFromRequest(req));
    void audit({ actorType: 'business', actorId: req.businessUserId, action: 'account.password_change', targetType: 'business', targetId: req.businessUserId, ip: req.ip });
    res.json(tokens);
  } catch (err) { next(err); }
});

router.patch('/me/notifications', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const prefs = businessNotifyPrefsSchema.parse(req.body);
    res.json(await businessService.setNotificationPrefs(req.businessUserId!, prefs));
  } catch (err) { next(err); }
});

// Persist the chosen app language so transactional emails stay localized.
router.patch('/me/locale', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const locale = localeSchema.parse((req.body as { locale?: unknown }).locale);
    await businessService.setLocale(req.businessUserId!, locale);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Earnings / billing: this clinic's commission owed, statements, recent entries.
router.get('/commissions/summary', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    res.json(await commissionService.clinicSummary(req.clinicId!));
  } catch (err) { next(err); }
});

router.post('/auth/verify-email/request', requireBusinessAuth, emailVerifyLimiter, async (req: BusinessAuthedRequest, res, next) => {
  try {
    res.json({ ok: true, ...(await businessService.requestEmailVerification(req.businessUserId!, localeFromRequest(req))) });
  } catch (err) { next(err); }
});

router.post('/auth/verify-email/confirm', requireBusinessAuth, emailConfirmLimiter, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { code } = businessVerifyEmailSchema.parse(req.body);
    await businessService.confirmEmailVerification(req.businessUserId!, code, localeFromRequest(req));
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Profile ───────────────────────────────────────────────────────────────────

router.get('/profile', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    let clinic = await prisma.clinic.findUnique({
      where:   { id: req.clinicId! },
      include: { services: { orderBy: { name: 'asc' } } },
    });
    if (!clinic) return res.status(404).json({ error: 'Not found' });
    // Self-heal: a clinic that has products sells products. Corrects shops created
    // before the flag was auto-set, so they reliably get the Orders UI.
    if (!clinic.sellsProducts) {
      const hasListing = await prisma.listing.findFirst({ where: { clinicId: clinic.id }, select: { id: true } });
      if (hasListing) {
        clinic = await prisma.clinic.update({
          where: { id: clinic.id }, data: { sellsProducts: true },
          include: { services: { orderBy: { name: 'asc' } } },
        });
      }
    }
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
    // category is nullable in spirit; the column is non-null so store '' when absent.
    const service = await prisma.service.create({
      data: { ...data, category: (data.category ?? '').trim(), clinicId: req.clinicId! },
    });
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

// ── Shop listings (products: food / items / pets) ───────────────────────────────

router.get('/listings', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const listings = await prisma.listing.findMany({
      where: { clinicId: req.clinicId! },
      orderBy: { createdAt: 'desc' },
    });
    res.json(listings);
  } catch (err) { next(err); }
});

router.post('/listings', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const data = UpsertListingSchema.parse(req.body);
    const listing = await prisma.listing.create({
      data: { ...data, category: (data.category ?? '').trim(), clinicId: req.clinicId! },
    });
    // A business that lists a product sells products — keep the flag in sync so
    // store mode + the consumer storefront reflect reality.
    await prisma.clinic.updateMany({ where: { id: req.clinicId!, sellsProducts: false }, data: { sellsProducts: true } });
    res.status(201).json(listing);
  } catch (err) { next(err); }
});

router.patch('/listings/:id', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const existing = await prisma.listing.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! },
    });
    if (!existing) return res.status(404).json({ error: 'Listing not found' });
    const data = UpsertListingSchema.partial().parse(req.body);
    const listing = await prisma.listing.update({ where: { id: req.params.id }, data });
    res.json(listing);
  } catch (err) { next(err); }
});

router.delete('/listings/:id', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const existing = await prisma.listing.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! },
    });
    if (!existing) return res.status(404).json({ error: 'Listing not found' });
    await prisma.listing.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ── Orders (store side; customers place them via the storefront) ─────────────────

router.get('/orders', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { clinicId: req.clinicId! },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, fullName: true } } },
    });
    res.json(orders);
  } catch (err) { next(err); }
});

// GET /business/notifications — the clinic's inbox (newest first) + unread count.
router.get('/notifications', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({ where: { clinicId: req.clinicId! }, orderBy: { createdAt: 'desc' }, take: 60 }),
      prisma.notification.count({ where: { clinicId: req.clinicId!, readAt: null } }),
    ]);
    res.json({ items, unread });
  } catch (err) { next(err); }
});

router.post('/notifications/read-all', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    await prisma.notification.updateMany({ where: { clinicId: req.clinicId!, readAt: null }, data: { readAt: new Date() } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Full order record for the business (incl. the customer's contact, since the
// store has a real transaction with them and needs it to fulfil/deliver).
router.get('/orders/:id', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! },
      include: { user: { select: { id: true, fullName: true, phone: true, email: true } } },
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (err) { next(err); }
});

router.patch('/orders/:id/status', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const status = z.enum(ORDER_STATUSES).parse((req.body as { status?: string }).status);
    const existing = await prisma.order.findFirst({ where: { id: req.params.id, clinicId: req.clinicId! } });
    if (!existing) return res.status(404).json({ error: 'Order not found' });
    const order = await prisma.order.update({ where: { id: req.params.id }, data: { status } });
    // Return reserved stock if the store cancels an order that wasn't already cancelled.
    if (status === 'canceled' && existing.status !== 'canceled') await restoreOrderStock(existing.items);
    // Let the customer know live (toast + refresh) when their order moves.
    if (existing.userId) emitToUser(existing.userId, RT.orderUpdated, { orderId: order.id, kind: status });
    // Push the customer on the change, and email a receipt once it's complete.
    if (status !== existing.status) {
      void notifyOrderStatus(order.id, status);
      if (status === 'fulfilled') emailOrderReceipt(order.id);
    }
    res.json(order);
  } catch (err) { next(err); }
});

// Store marks the order paid (cash/card settled in person on handover).
router.patch('/orders/:id/paid', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const paid = z.boolean().parse((req.body as { paid?: boolean }).paid);
    const existing = await prisma.order.findFirst({ where: { id: req.params.id, clinicId: req.clinicId! } });
    if (!existing) return res.status(404).json({ error: 'Order not found' });
    const order = await prisma.order.update({ where: { id: req.params.id }, data: { paid } });
    if (existing.userId) emitToUser(existing.userId, RT.orderUpdated, { orderId: order.id, kind: 'paid' });
    res.json(order);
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

    // A clinic creating a booking itself (walk-in / phone) confirms it directly,
    // regardless of the autoConfirm setting (which only gates customer requests).
    const booking = await prisma.appointment.create({
      data: {
        petId:       input.petId,
        clinicId:    req.clinicId!,
        serviceId:   input.serviceId,
        type:        input.type,
        status:      'confirmed',
        confirmedAt: new Date(),
        startsAt,
        endsAt,
        notes:       input.notes,
        events: {
          create: { type: 'created', actor: 'clinic', meta: { status: 'confirmed' } },
        },
      },
      include: {
        service: true,
        clinic: { select: { name: true } },
        pet: {
          select: {
            id: true, name: true, species: true, breed: true, birthDate: true, photoUrl: true,
            owner: { select: { id: true, fullName: true, email: true, phone: true, locale: true } },
          },
        },
      },
    });

    // Notify the pet owner that the clinic booked an appointment for them.
    void notifyUserBooking(
      pet.ownerId,
      'New appointment',
      `Your "${service.name}" appointment for ${pet.name} has been scheduled.`,
      { screen: 'appointment', appointmentId: booking.id },
    );

    // Live-refresh the owner's appointments + real-time toast.
    emitToUser(pet.ownerId, RT.bookingNew, {
      appointmentId: booking.id, kind: 'new', petName: pet.name, serviceName: service.name,
    });

    if (booking.pet.owner.email) {
      emailBooking('confirmed', {
        to: booking.pet.owner.email, locale: booking.pet.owner.locale, audience: 'consumer',
        clinicName: booking.clinic.name, serviceName: service.name, petName: pet.name,
        startsAt, appointmentId: booking.id,
      });
    }

    res.status(201).json(booking);
  } catch (err) { next(err); }
});

// Map a target status to its timeline event type + owner notification phrase.
const STATUS_EVENT: Record<AppointmentStatus, AppointmentEventType | null> = {
  pending:          null,
  confirmed:        'confirmed',
  awaiting_outcome: null,
  completed:        'completed',
  no_show:          'no_show',
  canceled:         'canceled',
  expired:          'expired',
};
const STATUS_PHRASE: Record<AppointmentStatus, string> = {
  pending:          'is awaiting confirmation',
  confirmed:        'is confirmed',
  awaiting_outcome: 'needs an outcome',
  completed:        'was completed',
  no_show:          'was marked as a no-show',
  canceled:         'was cancelled',
  expired:          'expired',
};
// Which status changes earn a customer email (skip no_show / awaiting_outcome).
const STATUS_EMAIL: Partial<Record<AppointmentStatus, BookingEmailKind>> = {
  confirmed: 'confirmed',
  canceled:  'cancelled',
  completed: 'completed',
};

router.patch('/bookings/:id/status', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const parsed = appointmentStatusSchema.safeParse((req.body as { status?: unknown }).status);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid status' });
    const status = parsed.data;
    const reason = typeof (req.body as { reason?: unknown }).reason === 'string'
      ? (req.body as { reason: string }).reason
      : undefined;

    const existing = await prisma.appointment.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! },
    });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });

    // Enforce the lifecycle. A no-op (same status) short-circuits to a 200.
    if (status === existing.status) {
      const same = await prisma.appointment.findUnique({
        where: { id: req.params.id },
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
      return res.json(same);
    }
    assertTransition(existing.status as AppointmentStatus, status);

    const now = new Date();
    const eventType = STATUS_EVENT[status];
    const updated = await prisma.appointment.update({
      where: { id: req.params.id },
      data:  {
        status,
        ...(status === 'confirmed' ? { confirmedAt: now } : {}),
        ...(status === 'completed' ? { completedAt: now } : {}),
        ...(status === 'canceled'
          ? { cancelledBy: 'clinic', cancelReason: reason, cancelledAt: now }
          : {}),
        ...(eventType
          ? { events: { create: { type: eventType, actor: 'clinic' as const, meta: reason ? { reason } : undefined } } }
          : {}),
      },
      include: {
        service: true,
        clinic: { select: { name: true } },
        pet: {
          select: {
            id: true, name: true, species: true, breed: true, birthDate: true, photoUrl: true,
            owner: { select: { id: true, fullName: true, email: true, phone: true, locale: true } },
          },
        },
      },
    });

    // Accrue platform commission when a booking completes (idempotent + self-
    // gating on status; the reconcile safety net covers any lost write).
    void commissionService.accrueForAppointment(updated).catch(() => { /* reconcile backfills */ });

    // Payment hold lifecycle: capture the held funds on confirm, release the hold
    // (or refund a captured payment) on cancel. Self-gating + best-effort.
    if (status === 'confirmed') void paymentsService.captureForAppointment(updated.id).catch(() => {});
    else if (status === 'canceled') void paymentsService.onAppointmentCancelled(updated.id).catch(() => {});

    // Notify the pet owner of the status change (best-effort).
    void notifyUserBooking(
      updated.pet.owner.id,
      'Appointment update',
      `Your "${updated.service.name}" appointment for ${updated.pet.name} ${STATUS_PHRASE[status]}.`,
      { screen: 'appointment', appointmentId: updated.id },
    );

    // Live-refresh the owner's appointments + real-time toast for the big moments.
    const toastKind =
      status === 'confirmed' ? 'confirmed'
        : status === 'canceled' ? 'declined'
          : status === 'completed' ? 'completed'
            : 'updated';
    emitToUser(updated.pet.owner.id, RT.bookingUpdated, {
      appointmentId: updated.id, kind: toastKind, petName: updated.pet.name, serviceName: updated.service.name,
    });

    const emailKind = STATUS_EMAIL[status];
    if (emailKind && updated.pet.owner.email) {
      emailBooking(emailKind, {
        to: updated.pet.owner.email, locale: updated.pet.owner.locale, audience: 'consumer',
        clinicName: updated.clinic.name, serviceName: updated.service.name, petName: updated.pet.name,
        startsAt: updated.startsAt, reason: emailKind === 'cancelled' ? reason : undefined,
        appointmentId: updated.id,
      });
    }

    res.json(updated);
  } catch (err) { next(err); }
});

// Reschedule a booking to a new time (re-checks the pet's availability).
router.patch('/bookings/:id/reschedule', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { startsAt: startsAtIso } = RescheduleBookingSchema.parse(req.body);
    const existing = await prisma.appointment.findFirst({
      where:   { id: req.params.id, clinicId: req.clinicId! },
      include: { service: { select: { durationMin: true } } },
    });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });
    if (!['pending', 'confirmed'].includes(existing.status)) {
      return res.status(409).json({ error: 'Only upcoming bookings can be rescheduled.' });
    }

    const startsAt = new Date(startsAtIso);
    const endsAt   = new Date(startsAt.getTime() + existing.service.durationMin * 60_000);
    appointmentsService.assertFutureBooking(startsAt);
    await appointmentsService.assertPetAvailable(existing.petId, startsAt, endsAt, existing.id);

    const updated = await prisma.appointment.update({
      where: { id: req.params.id },
      data:  {
        startsAt,
        endsAt,
        events: {
          create: {
            type:  'rescheduled',
            actor: 'clinic',
            meta:  { oldStartsAt: existing.startsAt.toISOString(), newStartsAt: startsAt.toISOString() },
          },
        },
      },
      include: {
        service: true,
        clinic: { select: { name: true } },
        pet: {
          select: {
            id: true, name: true, species: true, breed: true, birthDate: true, photoUrl: true,
            owner: { select: { id: true, fullName: true, email: true, phone: true, locale: true } },
          },
        },
      },
    });

    void notifyUserBooking(
      updated.pet.owner.id,
      'Appointment rescheduled',
      `Your "${updated.service.name}" appointment for ${updated.pet.name} was moved to a new time.`,
      { screen: 'appointment', appointmentId: updated.id },
    );
    emitToUser(updated.pet.owner.id, RT.bookingUpdated, {
      appointmentId: updated.id, kind: 'rescheduled', petName: updated.pet.name, serviceName: updated.service.name,
    });

    if (updated.pet.owner.email) {
      emailBooking('rescheduled', {
        to: updated.pet.owner.email, locale: updated.pet.owner.locale, audience: 'consumer',
        clinicName: updated.clinic.name, serviceName: updated.service.name, petName: updated.pet.name,
        startsAt: updated.startsAt, previousStartsAt: existing.startsAt, appointmentId: updated.id,
      });
    }

    res.json(updated);
  } catch (err) { next(err); }
});

// Timeline events for a booking (for the detail screen's status history).
router.get('/bookings/:id/events', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const booking = await prisma.appointment.findFirst({
      where: { id: req.params.id, clinicId: req.clinicId! }, select: { id: true },
    });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    const events = await prisma.appointmentEvent.findMany({
      where: { appointmentId: req.params.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json(events);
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
      const isUpcoming = (appt.status === 'pending' || appt.status === 'confirmed') && appt.startsAt > now;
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

    // A customer is anyone who has BOOKED or ORDERED from this business.
    const [appts, orders, upcomingRows] = await Promise.all([
      prisma.appointment.findMany({
        where:   { clinicId: req.clinicId! },
        select: {
          startsAt: true, status: true,
          pet: {
            select: {
              id: true, name: true, species: true, photoUrl: true,
              owner: { select: { id: true, fullName: true, email: true, phone: true } },
            },
          },
        },
        orderBy: { startsAt: 'desc' },
      }),
      prisma.order.findMany({
        where:   { clinicId: req.clinicId!, userId: { not: null } },
        select: { createdAt: true, status: true, user: { select: { id: true, fullName: true, email: true, phone: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.appointment.findMany({
        where:   { clinicId: req.clinicId!, startsAt: { gt: now } },
        select: { startsAt: true, pet: { select: { owner: { select: { id: true } } } } },
        orderBy: { startsAt: 'asc' },
      }),
    ]);

    const nextByOwner = new Map<string, string>();
    for (const a of upcomingRows) {
      const ownerId = a.pet.owner.id;
      if (!nextByOwner.has(ownerId)) nextByOwner.set(ownerId, a.startsAt.toISOString());
    }

    type User = { id: string; fullName: string; email: string; phone: string | null };
    type Pet = { id: string; name: string; species: string; photoUrl: string | null };
    type Entry = {
      user: User; pets: Map<string, Pet>;
      firstAt: string; lastAt: string;
      totalBookings: number; totalOrders: number; completed: number;
    };
    const map = new Map<string, Entry>();
    const touch = (user: User, iso: string): Entry => {
      let e = map.get(user.id);
      if (!e) { e = { user, pets: new Map(), firstAt: iso, lastAt: iso, totalBookings: 0, totalOrders: 0, completed: 0 }; map.set(user.id, e); }
      if (iso < e.firstAt) e.firstAt = iso;
      if (iso > e.lastAt) e.lastAt = iso;
      return e;
    };

    for (const a of appts) {
      const { owner, ...pet } = a.pet;
      const e = touch(owner, a.startsAt.toISOString());
      e.pets.set(pet.id, pet);
      e.totalBookings++;
      if (a.status === 'completed') e.completed++;
    }
    for (const o of orders) {
      if (!o.user) continue;
      const e = touch(o.user, o.createdAt.toISOString());
      e.totalOrders++;
      if (o.status === 'fulfilled') e.completed++;
    }

    const customers = Array.from(map.values())
      .map((e) => {
        const nextBookingAt = nextByOwner.get(e.user.id) ?? null;
        return {
          ...e.user,
          pets: Array.from(e.pets.values()),
          lastBooking: e.lastAt,
          firstBookingAt: e.firstAt,
          totalBookings: e.totalBookings,
          totalOrders: e.totalOrders,
          nextBookingAt,
          loyaltyPoints: e.completed * 250,
          status: computeStatus(e.completed, e.lastAt, nextBookingAt),
        };
      })
      .sort((a, b) => b.lastBooking.localeCompare(a.lastBooking));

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
    const { token, platform } = req.body as { token?: string; platform?: 'ios' | 'android' };
    if (!token) return res.status(400).json({ error: 'token required' });
    await prisma.businessUser.update({
      where: { id: req.businessUserId! },
      data:  { pushToken: token, pushPlatform: platform === 'ios' || platform === 'android' ? platform : null },
    });
    res.status(204).send();
  } catch (err) { next(err); }
});

// Detach this device's push token on sign-out so a signed-out business stops
// receiving pushes. Clears the single token field for the authed business user.
router.post('/push-token/unregister', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    await prisma.businessUser.update({
      where: { id: req.businessUserId! },
      data:  { pushToken: null, pushPlatform: null },
    });
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
