/**
 * Single frontend source of truth for appointment status presentation and the
 * lifecycle (mirrors server/src/modules/appointments/lifecycle.ts). Consumed by
 * the appointment card, both detail screens, both list screens and the business
 * bookings screen so badges, tabs and action gating never disagree.
 */
import type { AppointmentStatus } from '@/types';
import type { BadgeTone } from '@/components/feedback/Badge';

export interface StatusMeta {
  tone: BadgeTone;
  /** i18n key for the consumer-facing label (visits.*). */
  consumerKey: string;
  /** i18n key for the business-facing label (business.*). */
  businessKey: string;
}

export const STATUS_META: Record<AppointmentStatus, StatusMeta> = {
  pending:          { tone: 'accent',    consumerKey: 'visits.statusPending',         businessKey: 'business.statusPending'         },
  confirmed:        { tone: 'primary',   consumerKey: 'visits.statusConfirmed',       businessKey: 'business.statusConfirmed'       },
  awaiting_outcome: { tone: 'secondary', consumerKey: 'visits.statusAwaitingOutcome', businessKey: 'business.statusAwaitingOutcome' },
  completed:        { tone: 'success',   consumerKey: 'visits.statusCompleted',       businessKey: 'business.statusCompleted'       },
  no_show:          { tone: 'warning',   consumerKey: 'visits.statusNoShow',          businessKey: 'business.statusNoShow'          },
  canceled:         { tone: 'danger',    consumerKey: 'visits.statusCancelled',       businessKey: 'business.statusCancelled'       },
  expired:          { tone: 'neutral',   consumerKey: 'visits.statusExpired',         businessKey: 'business.statusExpired'         },
};

/** Tab groupings for the consumer appointments screen (status-driven, not date). */
export const UPCOMING_STATUSES: AppointmentStatus[] = ['pending', 'confirmed'];
export const PAST_STATUSES: AppointmentStatus[] = ['awaiting_outcome', 'completed', 'no_show', 'expired'];
export const CANCELLED_STATUSES: AppointmentStatus[] = ['canceled'];

/** Allowed transitions, mirroring the server. Empty = terminal. */
export const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending:          ['confirmed', 'canceled', 'expired'],
  confirmed:        ['awaiting_outcome', 'completed', 'no_show', 'canceled'],
  awaiting_outcome: ['completed', 'no_show'],
  completed:        [],
  no_show:          [],
  canceled:         [],
  expired:          [],
};

export const isUpcomingStatus = (s: AppointmentStatus) => UPCOMING_STATUSES.includes(s);
export const canTransition = (from: AppointmentStatus, to: AppointmentStatus) =>
  (TRANSITIONS[from] ?? []).includes(to);
/** Can this booking still be rescheduled / cancelled by either party? */
export const isReschedulable = (s: AppointmentStatus) => s === 'pending' || s === 'confirmed';
