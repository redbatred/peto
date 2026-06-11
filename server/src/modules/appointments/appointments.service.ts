import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { notifyClinic } from '@/utils/notify';
import { notifyAdmins } from '@/modules/admin/admin.push';
import { emitToClinic } from '@/realtime/io';
import { RT } from '@/realtime/events';
import type { CreateAppointmentInput, UpdateAppointmentInput } from './appointments.schemas';

export const appointmentsService = {
  /** Reject bookings in the past (small grace for clock skew). */
  assertFutureBooking(startsAt: Date) {
    if (startsAt.getTime() < Date.now() - 60_000) {
      throw new HttpError(400, 'Please pick a time in the future.');
    }
  },

  /**
   * Ensure a pet isn't already booked during [startsAt, endsAt). A pet can only
   * be in one place at a time, so any overlapping non-cancelled appointment is a
   * conflict. Reusable across the consumer and business booking paths.
   */
  async assertPetAvailable(petId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
    const conflict = await prisma.appointment.findFirst({
      where: {
        petId,
        status:   { not: 'canceled' },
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

  async createAppointment(userId: string, input: CreateAppointmentInput) {
    const pet = await prisma.pet.findFirst({ where: { id: input.petId, ownerId: userId } });
    if (!pet) throw new HttpError(404, 'Pet not found');

    const service = await prisma.service.findUnique({ where: { id: input.serviceId } });
    if (!service) throw new HttpError(404, 'Service not found');

    const startsAt = new Date(input.startsAt);
    const endsAt   = new Date(startsAt.getTime() + service.durationMin * 60_000);

    this.assertFutureBooking(startsAt);
    await this.assertPetAvailable(input.petId, startsAt, endsAt);

    const appointment = await prisma.appointment.create({
      data: {
        petId:     input.petId,
        clinicId:  input.clinicId,
        serviceId: input.serviceId,
        type:      input.type,
        status:    'upcoming',
        startsAt,
        endsAt,
        notes:     input.notes,
      },
    });

    // Notify the business owner (best-effort, non-blocking)
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } });
    void notifyClinic(
      input.clinicId,
      'New Booking 🐾',
      `${user?.fullName ?? 'A customer'} booked "${service.name}" for ${pet.name}.`,
      { screen: 'booking', appointmentId: appointment.id },
    );

    // Live-refresh the clinic's bookings list.
    emitToClinic(input.clinicId, RT.bookingNew, { appointmentId: appointment.id });

    void notifyAdmins({
      title: 'New booking',
      body: `${user?.fullName ?? 'A customer'} booked "${service.name}" for ${pet.name}.`,
      type: 'booking',
      url: '/bookings',
      tag: 'booking',
    });

    return appointment;
  },

  async updateAppointment(id: string, userId: string, input: UpdateAppointmentInput) {
    const existing = await prisma.appointment.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Appointment not found');
    return prisma.appointment.update({ where: { id }, data: input });
  },

  async deleteAppointment(id: string, userId: string) {
    const existing = await prisma.appointment.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Appointment not found');
    await prisma.appointment.delete({ where: { id } });
  },

  async cancelAppointment(id: string, userId: string) {
    const existing = await prisma.appointment.findFirst({
      where:   { id, pet: { ownerId: userId } },
      include: { pet: { select: { name: true } }, service: { select: { name: true } } },
    });
    if (!existing) throw new HttpError(404, 'Appointment not found');
    if (existing.status === 'canceled') throw new HttpError(409, 'Appointment is already cancelled');

    const updated = await prisma.appointment.update({ where: { id }, data: { status: 'canceled' } });

    // Notify the clinic that the customer cancelled (best-effort).
    void notifyClinic(
      existing.clinicId,
      'Booking cancelled',
      `A customer cancelled "${existing.service.name}" for ${existing.pet.name}.`,
      { screen: 'booking', appointmentId: id },
    );

    // Live-refresh the clinic's bookings list.
    emitToClinic(existing.clinicId, RT.bookingUpdated, { appointmentId: id });

    void notifyAdmins({
      title: 'Booking cancelled',
      body: `"${existing.service.name}" for ${existing.pet.name} was cancelled by the customer.`,
      type: 'booking',
      url: '/bookings',
      tag: 'booking',
    });

    return updated;
  },
};
