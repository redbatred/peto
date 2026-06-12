import { describe, it, expect } from 'vitest';
import { slotStatus, isClinicClosedOn, daySlot } from './availability';
import type { OpeningHourSlot } from '@/types';

// A fixed future weekday so "past" logic is driven solely by the injected `now`.
const DATE = new Date(2999, 0, 4, 0, 0, 0, 0);
const WEEKDAY = DATE.getDay() as OpeningHourSlot['day'];
const NOW = new Date(2999, 0, 4, 8, 0, 0, 0); // 08:00 that morning

const openHours: OpeningHourSlot[] = [
  { day: WEEKDAY, opensAt: '09:00', closesAt: '17:00', isClosed: false } as OpeningHourSlot,
];
const closedHours: OpeningHourSlot[] = [
  { day: WEEKDAY, opensAt: '09:00', closesAt: '17:00', isClosed: true } as OpeningHourSlot,
];

const base = { date: DATE, durationMin: 30, busy: [], now: NOW };

describe('slotStatus', () => {
  it('marks an open, future, free slot as available', () => {
    expect(slotStatus({ ...base, slot: '10:00', openingHours: openHours })).toEqual({
      disabled: false,
    });
  });

  it('disables slots in the past', () => {
    expect(slotStatus({ ...base, slot: '07:30', openingHours: openHours })).toEqual({
      disabled: true,
      reason: 'past',
    });
  });

  it('disables slots before opening time', () => {
    expect(slotStatus({ ...base, slot: '08:30', openingHours: openHours }).reason).toBe('closed');
  });

  it('disables slots whose end runs past closing time', () => {
    expect(slotStatus({ ...base, slot: '16:45', openingHours: openHours }).reason).toBe('closed');
  });

  it('disables every slot on a closed day', () => {
    expect(slotStatus({ ...base, slot: '10:00', openingHours: closedHours }).reason).toBe('closed');
  });

  it('disables slots that overlap an existing booking', () => {
    const busy = [
      {
        startsAt: new Date(2999, 0, 4, 10, 0).toISOString(),
        endsAt: new Date(2999, 0, 4, 11, 0).toISOString(),
      },
    ];
    expect(slotStatus({ ...base, slot: '10:30', openingHours: openHours, busy }).reason).toBe('booked');
    // A slot just after the booking ends is free again.
    expect(slotStatus({ ...base, slot: '11:00', openingHours: openHours, busy }).disabled).toBe(false);
  });

  it('treats clinics with no configured hours as open (only past/booked apply)', () => {
    expect(slotStatus({ ...base, slot: '10:00', openingHours: undefined }).disabled).toBe(false);
    expect(slotStatus({ ...base, slot: '07:00', openingHours: undefined }).reason).toBe('past');
  });
});

describe('isClinicClosedOn / daySlot', () => {
  it('finds the opening-hour entry for the weekday', () => {
    expect(daySlot(openHours, DATE)?.opensAt).toBe('09:00');
  });

  it('reports closed when the day is flagged closed or missing', () => {
    expect(isClinicClosedOn(closedHours, DATE)).toBe(true);
    expect(isClinicClosedOn([], DATE)).toBe(false); // unconfigured = assume open
    expect(isClinicClosedOn(openHours, DATE)).toBe(false);
  });
});
