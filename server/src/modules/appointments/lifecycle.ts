/**
 * Appointment lifecycle: the single source of truth for statuses, the allowed
 * transitions between them, and which statuses occupy a time slot. Imported by
 * the consumer appointments module, the business module, the availability
 * endpoint and the scheduler so they can never drift apart.
 */
import { z } from 'zod';
import { HttpError } from '@/middleware/error';
import type { Prisma, PrismaClient } from '@prisma/client';

export const APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'awaiting_outcome',
  'completed',
  'no_show',
  'canceled',
  'expired',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const appointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);

/**
 * Allowed next states for each status. Empty array = terminal. `create` is a
 * synthetic origin used only to validate the initial status on booking.
 */
export const TRANSITIONS: Record<AppointmentStatus | 'create', AppointmentStatus[]> = {
  create:           ['pending', 'confirmed'],
  pending:          ['confirmed', 'canceled', 'expired'],
  confirmed:        ['awaiting_outcome', 'completed', 'no_show', 'canceled'],
  awaiting_outcome: ['completed', 'no_show'],
  completed:        [],
  no_show:          [],
  canceled:         [],
  expired:          [],
};

/**
 * Statuses that occupy the time slot. A pet/clinic with a booking in any of
 * these states is busy; canceled / no_show / expired free the slot.
 */
export const BLOCKING_STATUSES: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'awaiting_outcome',
  'completed',
];

/** Statuses the consumer still considers "upcoming" (future-facing). */
export const UPCOMING_STATUSES: AppointmentStatus[] = ['pending', 'confirmed'];

/** Throw 409 unless `to` is a legal next state from `from`. */
export function assertTransition(from: AppointmentStatus | 'create', to: AppointmentStatus): void {
  const allowed = TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new HttpError(409, `Cannot change appointment from "${from}" to "${to}".`);
  }
}

export type AppointmentEventType =
  | 'created'
  | 'confirmed'
  | 'rescheduled'
  | 'completed'
  | 'no_show'
  | 'canceled'
  | 'expired';

export type EventActor = 'customer' | 'clinic' | 'system';

/** Append an immutable timeline event. Accepts a tx client or the base client. */
export function logAppointmentEvent(
  client: PrismaClient | Prisma.TransactionClient,
  appointmentId: string,
  type: AppointmentEventType,
  actor: EventActor,
  meta?: Prisma.InputJsonValue,
) {
  return client.appointmentEvent.create({
    data: { appointmentId, type, actor, ...(meta !== undefined ? { meta } : {}) },
  });
}
