import cron from 'node-cron';
import { startOfDay, endOfDay, addDays } from 'date-fns';
import { prisma } from '@/prisma/client';
import { sendPushNotifications } from '@/utils/pushNotifications';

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

  // Appointments starting tomorrow - join through pet to get userId
  const appointments = await prisma.appointment.findMany({
    where:  { status: 'upcoming', startsAt: range },
    select: { id: true, startsAt: true, pet: { select: { name: true, ownerId: true } } },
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

  if (notifications.length > 0) {
    await sendPushNotifications(notifications);
  }
}

export function startScheduler() {
  // Run every day at 08:00 server local time
  cron.schedule('0 8 * * *', () => {
    sendDayBeforeAlerts().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[scheduler] day-before alerts failed:', err);
    });
  });
}
