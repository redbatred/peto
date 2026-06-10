import type { OpeningHourSlot } from '@/types';

export interface BusyInterval {
  startsAt: string;
  endsAt: string;
}

export type SlotReason = 'past' | 'closed' | 'booked';

export interface SlotStatus {
  disabled: boolean;
  reason?: SlotReason;
}

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** The clinic's opening-hour entry for the weekday of `date` (if any). */
export function daySlot(
  openingHours: OpeningHourSlot[] | undefined,
  date: Date,
): OpeningHourSlot | undefined {
  if (!openingHours?.length) return undefined;
  const day = date.getDay() as OpeningHourSlot['day'];
  return openingHours.find((h) => h.day === day);
}

/**
 * Whether the clinic is closed on `date`. If no hours are configured at all we
 * assume the clinic is open (don't disable everything for un-configured clinics).
 */
export function isClinicClosedOn(
  openingHours: OpeningHourSlot[] | undefined,
  date: Date,
): boolean {
  if (!openingHours?.length) return false;
  const slot = daySlot(openingHours, date);
  return !slot || slot.isClosed;
}

/** Whether a given time slot should be disabled, and why. */
export function slotStatus(args: {
  slot: string; // "09:30"
  date: Date; // selected day
  durationMin: number; // service duration
  openingHours?: OpeningHourSlot[];
  busy: BusyInterval[];
  now?: Date;
}): SlotStatus {
  const { slot, date, durationMin, openingHours, busy, now = new Date() } = args;

  const [h, m] = slot.split(':').map(Number);
  const start = new Date(date);
  start.setHours(h, m, 0, 0);
  const end = new Date(start.getTime() + durationMin * 60_000);

  // Already in the past (covers earlier times today).
  if (start.getTime() <= now.getTime()) return { disabled: true, reason: 'past' };

  // Outside the clinic's opening hours for that day.
  if (openingHours?.length) {
    const ds = daySlot(openingHours, date);
    if (!ds || ds.isClosed) return { disabled: true, reason: 'closed' };
    const slotStart = h * 60 + m;
    const slotEnd = slotStart + durationMin;
    if (slotStart < toMinutes(ds.opensAt) || slotEnd > toMinutes(ds.closesAt)) {
      return { disabled: true, reason: 'closed' };
    }
  }

  // Overlaps an existing booking.
  for (const b of busy) {
    const bs = new Date(b.startsAt).getTime();
    const be = new Date(b.endsAt).getTime();
    if (start.getTime() < be && end.getTime() > bs) {
      return { disabled: true, reason: 'booked' };
    }
  }

  return { disabled: false };
}
