import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { notifyClinic } from '@/utils/notify';
import { emailBooking } from '@/utils/mailNotify';
import { paymentsService } from '@/modules/payments/payments.service';
import type { SupportedLocale } from '@/utils/locale';
import { notifyAdmins } from '@/modules/admin/admin.push';
import { emitToClinic } from '@/realtime/io';
import { RT } from '@/realtime/events';
import {
  BLOCKING_STATUSES,
  assertTransition,
  type AppointmentStatus,
} from './lifecycle';
import type {
  CreateAppointmentInput,
  UpdateNotesInput,
} from './appointments.schemas';

export const appointmentsService = {
  /** Reject bookings in the past (small grace for clock skew). */
  assertFutureBooking(startsAt: Date) {
    if (startsAt.getTime() < Date.now() - 60_000) {
      throw new HttpError(400, 'Please pick a time in the future.');
    }
  },

  /**
   * Ensure a pet isn't already booked during [startsAt, endsAt). A pet can only
   * be in one place at a time, so any overlapping appointment in a slot-blocking
   * state is a conflict. Canceled / no-show / expired slots are free again.
   * Reusable across the consumer and business booking paths.
   */
  async assertPetAvailable(petId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
    const conflict = await prisma.appointment.findFirst({
      where: {
        petId,
        status:   { in: BLOCKING_STATUSES },
        startsAt: { lt: endsAt },
        endsAt:   { gt: startsAt },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (conflict) {
      throw new HttpError(409, 'This pet already has an appointment during that time.');
    }
  },

  async listAppointments(userId: string, petId?: string) {
    if (petId) {
      const pet = await prisma.pet.findFirst({ where: { id: petId, ownerId: userId } });
      if (!pet) throw new HttpError(404, 'Pet not found');
      return prisma.appointment.findMany({
        where: { petId },
        orderBy: { startsAt: 'asc' },
      });
    }
    return prisma.appointment.findMany({
      where: { pet: { ownerId: userId } },
      orderBy: { startsAt: 'asc' },
    });
  },

  async createAppointment(userId: string, input: CreateAppointmentInput, locale?: SupportedLocale) {
    const pet = await prisma.pet.findFirst({ where: { id: input.petId, ownerId: userId } });
    if (!pet) throw new HttpError(404, 'Pet not found');

    const service = await prisma.service.findUnique({ where: { id: input.serviceId } });
    if (!service) throw new HttpError(404, 'Service not found');

    const clinic = await prisma.clinic.findUnique({
      where: { id: input.clinicId },
      select: { autoConfirm: true, name: true, businessUser: { select: { email: true, locale: true } } },
    });
    if (!clinic) throw new HttpError(404, 'Clinic not found');

    const startsAt = new Date(input.startsAt);
    const endsAt   = new Date(startsAt.getTime() + service.durationMin * 60_000);

    this.assertFutureBooking(startsAt);
    await this.assertPetAvailable(input.petId, startsAt, endsAt);

    const status: AppointmentStatus = clinic.autoConfirm ? 'confirmed' : 'pending';

    const appointment = await prisma.appointment.create({
      data: {
        petId:       input.petId,
        clinicId:    input.clinicId,
        serviceId:   input.serviceId,
        type:        input.type,
        status,
        startsAt,
        endsAt,
        notes:       input.notes,
        confirmedAt: status === 'confirmed' ? new Date() : null,
        events: {
          create: { type: 'created', actor: 'customer', meta: { status } },
        },
      },
    });

    // Notify the business owner (best-effort, non-blocking)
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true, email: true, locale: true },
    });
    void notifyClinic(
      input.clinicId,
      status === 'pending' ? 'Booking request 🐾' : 'New Booking 🐾',
      `${user?.fullName ?? 'A customer'} booked "${service.name}" for ${pet.name}.`,
      { screen: 'booking', appointmentId: appointment.id },
    );

    // Live-refresh the clinic's bookings list + pop a real-time toast.
    emitToClinic(input.clinicId, RT.bookingNew, {
      appointmentId: appointment.id, kind: 'new', petName: pet.name, serviceName: service.name,
    });

    void notifyAdmins({
      title: 'New booking',
      body: `${user?.fullName ?? 'A customer'} booked "${service.name}" for ${pet.name}.`,
      type: 'booking',
      url: '/bookings',
      tag: 'booking',
    });

    // The booking request carries the customer's live app language; prefer it
    // over the stored locale and refresh the stored value so the day-before
    // reminder (sent without a request) matches too.
    const customerLocale = locale ?? user?.locale;
    if (locale && user && user.locale !== locale) {
      void prisma.user.update({ where: { id: userId }, data: { locale } }).catch(() => {});
    }

    // Email the customer (confirmation or pending request) and the clinic owner.
    if (user?.email) {
      emailBooking(status === 'confirmed' ? 'confirmed' : 'requested', {
        to: user.email, locale: customerLocale, audience: 'consumer',
        clinicName: clinic.name, serviceName: service.name, petName: pet.name,
        startsAt, appointmentId: appointment.id,
      });
    }
    if (clinic.businessUser?.email) {
      emailBooking('newForClinic', {
        to: clinic.businessUser.email, locale: clinic.businessUser.locale, audience: 'business',
        clinicName: clinic.name, customerName: user?.fullName ?? 'A customer',
        serviceName: service.name, petName: pet.name, startsAt, appointmentId: appointment.id,
      });
    }

    return appointment;
  },

  /** Consumers can edit only their own notes. */
  async updateNotes(id: string, userId: string, input: UpdateNotesInput) {
    const existing = await prisma.appointment.findFirst({
      where: { id, pet: { ownerId: userId } },
      select: { id: true },
    });
    if (!existing) throw new HttpError(404, 'Appointment not found');
    return prisma.appointment.update({ where: { id }, data: { notes: input.notes } });
  },

  /** Move an upcoming (pending/confirmed) appointment to a new time. */
  async rescheduleAppointment(id: string, userId: string, startsAtIso: string, locale?: SupportedLocale) {
    const existing = await prisma.appointment.findFirst({
      where:   { id, pet: { ownerId: userId } },
      include: {
        service: { select: { durationMin: true, name: true } },
        pet: { select: { name: true } },
        clinic: { select: { name: true } },
      },
    });
    if (!existing) throw new HttpError(404, 'Appointment not found');
    if (!['pending', 'confirmed'].includes(existing.status)) {
      throw new HttpError(409, 'Only upcoming appointments can be rescheduled.');
    }

    const startsAt = new Date(startsAtIso);
    const endsAt   = new Date(startsAt.getTime() + existing.service.durationMin * 60_000);
    this.assertFutureBooking(startsAt);
    await this.assertPetAvailable(existing.petId, startsAt, endsAt, id);

    const updated = await prisma.appointment.update({
      where: { id },
      data:  {
        startsAt,
        endsAt,
        events: {
          create: {
            type:  'rescheduled',
            actor: 'customer',
            meta:  { oldStartsAt: existing.startsAt.toISOString(), newStartsAt: startsAt.toISOString() },
          },
        },
      },
    });

    void notifyClinic(
      existing.clinicId,
      'Booking rescheduled',
      `A customer moved "${existing.service.name}" for ${existing.pet.name}.`,
      { screen: 'booking', appointmentId: id },
    );
    emitToClinic(existing.clinicId, RT.bookingUpdated, {
      appointmentId: id, kind: 'rescheduled', petName: existing.pet.name, serviceName: existing.service.name,
    });

    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, locale: true } });
    if (owner?.email) {
      emailBooking('rescheduled', {
        to: owner.email, locale: locale ?? owner.locale, audience: 'consumer',
        clinicName: existing.clinic.name, serviceName: existing.service.name, petName: existing.pet.name,
        startsAt, previousStartsAt: existing.startsAt, appointmentId: id,
      });
    }

    return updated;
  },

  async cancelAppointment(id: string, userId: string, reason?: string, locale?: SupportedLocale) {
    const existing = await prisma.appointment.findFirst({
      where:   { id, pet: { ownerId: userId } },
      include: {
        pet: { select: { name: true } },
        service: { select: { name: true } },
        clinic: { select: { name: true } },
      },
    });
    if (!existing) throw new HttpError(404, 'Appointment not found');
    assertTransition(existing.status as AppointmentStatus, 'canceled');

    const updated = await prisma.appointment.update({
      where: { id },
      data:  {
        status:       'canceled',
        cancelledBy:  'customer',
        cancelReason: reason,
        cancelledAt:  new Date(),
        events: {
          create: { type: 'canceled', actor: 'customer', meta: reason ? { reason } : undefined },
        },
      },
    });

    // Notify the clinic that the customer cancelled (best-effort).
    void notifyClinic(
      existing.clinicId,
      'Booking cancelled',
      `A customer cancelled "${existing.service.name}" for ${existing.pet.name}.`,
      { screen: 'booking', appointmentId: id },
    );

    // Live-refresh the clinic's bookings list + real-time toast.
    emitToClinic(existing.clinicId, RT.bookingUpdated, {
      appointmentId: id, kind: 'cancelled', petName: existing.pet.name, serviceName: existing.service.name,
    });

    // Release the payment hold or refund a captured payment (best-effort).
    void paymentsService.onAppointmentCancelled(id).catch(() => {});

    void notifyAdmins({
      title: 'Booking cancelled',
      body: `"${existing.service.name}" for ${existing.pet.name} was cancelled by the customer.`,
      type: 'booking',
      url: '/bookings',
      tag: 'booking',
    });

    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, locale: true } });
    if (owner?.email) {
      emailBooking('cancelled', {
        to: owner.email, locale: locale ?? owner.locale, audience: 'consumer',
        clinicName: existing.clinic.name, serviceName: existing.service.name, petName: existing.pet.name,
        startsAt: existing.startsAt, reason, appointmentId: id,
      });
    }

    return updated;
  },
};
