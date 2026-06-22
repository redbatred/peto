import { sendMail, renderInfoEmail, appLink, type EmailDetailRow } from './mailer';
import { emailMessages } from './emailMessages';
import { notifyMessages } from './emailNotifyMessages';
import { normalizeLocale, type SupportedLocale } from './locale';

/**
 * Email side of the notification layer (mirrors utils/notify.ts for push). Every
 * function is fire-and-forget and NEVER throws: failures are logged, not raised,
 * so a mail hiccup can't break a booking or auth flow. Call sites `void` these.
 */

/** Format an appointment time in the recipient's language (Node ships full ICU). */
function formatWhen(date: Date, locale: SupportedLocale): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function fire(label: string, run: () => Promise<unknown>): void {
  void run().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(`[mailNotify] ${label} failed:`, err);
  });
}

/** Welcome email after a user confirms their address (consumer or business). */
export function emailWelcome(to: string, audience: 'consumer' | 'business', locale?: string | null): void {
  fire('welcome', async () => {
    const loc = normalizeLocale(locale);
    const n = notifyMessages(loc);
    const { text, html } = renderInfoEmail({
      locale: loc,
      heading: n.welcome.heading,
      intro: audience === 'business' ? n.welcome.business : n.welcome.consumer,
      ctaLabel: emailMessages(loc).cta,
      ctaUrl: appLink(''),
      hero: true,
    });
    await sendMail(to, n.welcome.heading, text, html);
  });
}

/** Security notification after a password change (consumer or business). */
export function emailPasswordChanged(to: string, locale?: string | null): void {
  fire('passwordChanged', async () => {
    const loc = normalizeLocale(locale);
    const n = notifyMessages(loc);
    const { text, html } = renderInfoEmail({
      locale: loc,
      heading: n.passwordChanged.heading,
      intro: n.passwordChanged.intro,
      note: n.passwordChanged.note,
    });
    await sendMail(to, n.passwordChanged.heading, text, html);
  });
}

export type BookingEmailKind =
  | 'confirmed'
  | 'requested'
  | 'newForClinic'
  | 'cancelled'
  | 'rescheduled'
  | 'reminder'
  | 'completed';

export interface BookingEmailInput {
  to: string;
  locale?: string | null;
  /** Consumer emails show the clinic; business emails show the customer. */
  audience: 'consumer' | 'business';
  clinicName: string;
  customerName?: string;
  serviceName?: string;
  petName?: string;
  startsAt: Date;
  previousStartsAt?: Date;
  reason?: string;
  appointmentId: string;
}

/** A booking lifecycle email (confirmed / requested / new / cancelled / ...). */
export function emailBooking(kind: BookingEmailKind, input: BookingEmailInput): void {
  fire(`booking:${kind}`, async () => {
    const loc = normalizeLocale(input.locale);
    const n = notifyMessages(loc);
    const ev = n.booking[kind];
    const L = n.labels;

    const intro = ev.intro
      .replace('{clinic}', input.clinicName)
      .replace('{customer}', input.customerName ?? '')
      .replace('{service}', input.serviceName ?? '');

    const rows: EmailDetailRow[] = [];
    if (input.audience === 'business' && input.customerName) {
      rows.push({ label: L.customer, value: input.customerName });
    } else {
      rows.push({ label: L.clinic, value: input.clinicName });
    }
    if (input.serviceName) rows.push({ label: L.service, value: input.serviceName });
    if (input.petName) rows.push({ label: L.pet, value: input.petName });
    if (kind === 'rescheduled' && input.previousStartsAt) {
      rows.push({ label: L.previousTime, value: formatWhen(input.previousStartsAt, loc) });
      rows.push({ label: L.newTime, value: formatWhen(input.startsAt, loc) });
    } else {
      rows.push({ label: L.when, value: formatWhen(input.startsAt, loc) });
    }
    if (kind === 'cancelled' && input.reason) rows.push({ label: L.reason, value: input.reason });

    const review = kind === 'completed';
    const ctaLabel = review ? n.cta.leaveReview : n.cta.viewBooking;
    // Business has no top-level booking deep link yet, so open the app; consumer
    // deep-links straight to the appointment (allow-listed in the app /open route).
    const ctaUrl = input.audience === 'business' ? appLink('') : appLink(`appointment/${input.appointmentId}`);

    const { text, html } = renderInfoEmail({ locale: loc, heading: ev.heading, intro, rows, ctaLabel, ctaUrl });
    await sendMail(input.to, ev.heading, text, html);
  });
}
