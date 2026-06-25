import cron from 'node-cron';
import { startOfDay, endOfDay, addDays } from 'date-fns';
import { prisma } from '@/prisma/client';
import { sendPushNotifications } from '@/utils/pushNotifications';
import { recordNotification } from '@/utils/notify';
import { emailBooking } from '@/utils/mailNotify';

function tomorrowRange() {
  const tomorrow = addDays(new Date(), 1);
  return { gte: startOfDay(tomorrow), lte: endOfDay(tomorrow) };
}

async function sendDayBeforeAlerts() {
  const range = tomorrowRange();

  // Reminders due tomorrow - join through pet to get userId.
  // Note: Prisma forbids `select` + `include` together (it throws at runtime),
  // so the pet relation is nested inside `select`.
  const reminders = await prisma.reminder.findMany({
    where:  { status: 'upcoming', dueAt: range },
    select: { id: true, title: true, pet: { select: { ownerId: true } } },
  });

  // Confirmed appointments starting tomorrow - join through pet to get userId.
  const appointments = await prisma.appointment.findMany({
    where:  { status: 'confirmed', startsAt: range },
    select: {
      id: true, startsAt: true,
      clinic: { select: { name: true } },
      service: { select: { name: true } },
      pet: { select: { name: true, ownerId: true, owner: { select: { email: true, locale: true } } } },
    },
  });

  const notifications = [
    ...reminders.map((r) => ({
      userId: r.pet.ownerId,
      title:  'Reminder tomorrow',
      body:   r.title,
      data:   { screen: 'edit-reminder', id: r.id },
    })),
    ...appointments.map((a) => ({
      userId: a.pet.ownerId,
      title:  'Appointment tomorrow',
      body:   `${a.pet.name}'s appointment`,
      data:   { screen: 'appointment', id: a.id },
    })),
  ];

  // Record each alert in the bell inbox too (these go out via the raw sender, not
  // notifyUser, so they'd otherwise never reach the in-app notification center).
  notifications.forEach((n) => void recordNotification({ userId: n.userId, title: n.title, body: n.body, data: n.data }));

  if (notifications.length > 0) {
    await sendPushNotifications(notifications);
  }

  // Email reminder for each appointment starting tomorrow. The cron runs once a
  // day for "tomorrow", so each appointment is emailed exactly once.
  for (const a of appointments) {
    if (a.pet.owner?.email) {
      emailBooking('reminder', {
        to: a.pet.owner.email, locale: a.pet.owner.locale, audience: 'consumer',
        clinicName: a.clinic.name, serviceName: a.service.name, petName: a.pet.name,
        startsAt: a.startsAt, appointmentId: a.id,
      });
    }
  }
}

/**
 * Advance appointments whose time has passed but whose outcome was never
 * recorded. Confirmed visits past their end time await an outcome from the
 * clinic; pending requests never confirmed before their start time expire.
 * Each transition writes a `system` timeline event. Returns the counts moved.
 */
export async function sweepStaleAppointments(now: Date = new Date()) {
  const dueConfirmed = await prisma.appointment.findMany({
    where:  { status: 'confirmed', endsAt: { lt: now } },
    select: { id: true },
  });
  const stalePending = await prisma.appointment.findMany({
    where:  { status: 'pending', startsAt: { lt: now } },
    select: { id: true },
  });

  // The awaiting_outcome move is a system bookkeeping nudge, not a real outcome,
  // so it isn't logged as a timeline event; the clinic's later completed/no_show
  // is what gets recorded.
  if (dueConfirmed.length > 0) {
    await prisma.appointment.updateMany({
      where: { id: { in: dueConfirmed.map((a) => a.id) } },
      data:  { status: 'awaiting_outcome' },
    });
  }
  for (const { id } of stalePending) {
    await prisma.appointment.update({
      where: { id },
      data:  { status: 'expired', events: { create: { type: 'expired', actor: 'system' } } },
    });
  }

  return { awaitingOutcome: dueConfirmed.length, expired: stalePending.length };
}

export function startScheduler() {
  // Run every day at 08:00 server local time
  cron.schedule('0 8 * * *', () => {
    sendDayBeforeAlerts().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[scheduler] day-before alerts failed:', err);
    });
  });

  // Every hour, move past appointments out of their upcoming states so they
  // stop showing as "upcoming" and surface for the clinic to close out.
  cron.schedule('0 * * * *', () => {
    sweepStaleAppointments().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[scheduler] stale-appointment sweep failed:', err);
    });
  });
}
