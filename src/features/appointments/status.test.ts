import { describe, it, expect } from 'vitest';
import {
  STATUS_META,
  TRANSITIONS,
  UPCOMING_STATUSES,
  PAST_STATUSES,
  CANCELLED_STATUSES,
  isUpcomingStatus,
  canTransition,
  isReschedulable,
} from './status';
import type { AppointmentStatus } from '@/types';

const ALL: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'awaiting_outcome',
  'completed',
  'no_show',
  'canceled',
  'expired',
];

describe('appointment status presentation', () => {
  it('has presentation metadata for every status', () => {
    for (const s of ALL) {
      expect(STATUS_META[s]).toBeDefined();
      expect(STATUS_META[s].consumerKey).toMatch(/^visits\./);
      expect(STATUS_META[s].businessKey).toMatch(/^business\./);
    }
  });

  it('partitions every status into exactly one tab group', () => {
    const groups = [UPCOMING_STATUSES, PAST_STATUSES, CANCELLED_STATUSES];
    for (const s of ALL) {
      const hits = groups.filter((g) => g.includes(s)).length;
      expect(hits, `status "${s}" should be in exactly one tab group`).toBe(1);
    }
  });
});

describe('appointment lifecycle transitions', () => {
  it('only allows whitelisted transitions', () => {
    expect(canTransition('pending', 'confirmed')).toBe(true);
    expect(canTransition('pending', 'canceled')).toBe(true);
    expect(canTransition('confirmed', 'completed')).toBe(true);
    expect(canTransition('awaiting_outcome', 'no_show')).toBe(true);
  });

  it('rejects illegal / backwards transitions', () => {
    expect(canTransition('completed', 'pending')).toBe(false);
    expect(canTransition('canceled', 'confirmed')).toBe(false);
    expect(canTransition('pending', 'completed')).toBe(false); // must confirm first
    expect(canTransition('expired', 'confirmed')).toBe(false);
  });

  it('treats completed/no_show/canceled/expired as terminal', () => {
    for (const s of ['completed', 'no_show', 'canceled', 'expired'] as AppointmentStatus[]) {
      expect(TRANSITIONS[s]).toEqual([]);
    }
  });

  it('never lists a status as its own next state', () => {
    for (const s of ALL) {
      expect(TRANSITIONS[s]).not.toContain(s);
    }
  });
});

describe('status helpers', () => {
  it('isUpcomingStatus matches the upcoming group', () => {
    expect(isUpcomingStatus('pending')).toBe(true);
    expect(isUpcomingStatus('confirmed')).toBe(true);
    expect(isUpcomingStatus('completed')).toBe(false);
    expect(isUpcomingStatus('canceled')).toBe(false);
  });

  it('only pending/confirmed bookings are reschedulable', () => {
    expect(isReschedulable('pending')).toBe(true);
    expect(isReschedulable('confirmed')).toBe(true);
    expect(isReschedulable('awaiting_outcome')).toBe(false);
    expect(isReschedulable('completed')).toBe(false);
    expect(isReschedulable('canceled')).toBe(false);
  });
});
