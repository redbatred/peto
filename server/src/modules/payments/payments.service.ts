import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { env } from '@/config/env';
import { configService } from '@/modules/config/config.service';
import { commissionService } from '@/modules/commissions/commission.service';
import { normalizeLocale } from '@/utils/locale';
import { mangopay, mangopayConfigured, mangopaySupportsCurrency, MANGOPAY_CURRENCIES } from './mangopay';

// Only a CONFIRMED booking can be paid in-app. A pending request at a
// manual-confirm clinic must be accepted first, so we never collect money for a
// booking the clinic might decline (we don't auto-refund yet).
const PAYABLE_STATUSES = ['confirmed'];

/** Why a booking can't be paid in-app (null when it can). */
function payableReason(args: { status: string; currency: string; priceCents: number; paymentStatus?: string | null }): string | null {
  if (!mangopayConfigured()) return 'not_configured';
  if (!mangopaySupportsCurrency(args.currency)) return 'currency_unsupported';
  if (args.priceCents <= 0) return 'no_amount';
  if (args.paymentStatus === 'succeeded') return 'already_paid';
  if (!PAYABLE_STATUSES.includes(args.status)) return 'not_payable_status';
  return null;
}

export const paymentsService = {
  /** Global availability of in-app payments (for the booking UI to gate on). */
  config() {
    return { enabled: mangopayConfigured(), currencies: MANGOPAY_CURRENCIES };
  },

  /** Whether a specific booking can be paid in-app, its amount, and current status. */
  async bookingInfo(userId: string, appointmentId: string) {
    const appt = await prisma.appointment.findFirst({
      where: { id: appointmentId, pet: { ownerId: userId } },
      select: {
        id: true, status: true,
        service: { select: { priceCents: true, currency: true } },
        payment: { select: { status: true } },
      },
    });
    if (!appt) throw new HttpError(404, 'Appointment not found');
    const reason = payableReason({
      status: appt.status,
      currency: appt.service.currency,
      priceCents: appt.service.priceCents,
      paymentStatus: appt.payment?.status,
    });
    return {
      enabled: mangopayConfigured(),
      payable: reason === null,
      reason,
      amountCents: appt.service.priceCents,
      currency: appt.service.currency,
      status: appt.payment?.status ?? null,
    };
  },

  /** Create a hosted Mangopay checkout for a booking; returns the URL to open. */
  async createCheckout(userId: string, appointmentId: string, locale?: string) {
    if (!mangopayConfigured()) throw new HttpError(503, 'In-app payments are not available.');
    const appt = await prisma.appointment.findFirst({
      where: { id: appointmentId, pet: { ownerId: userId } },
      select: { id: true, clinicId: true, status: true, service: { select: { priceCents: true, currency: true } } },
    });
    if (!appt) throw new HttpError(404, 'Appointment not found');

    const existing = await prisma.bookingPayment.findUnique({ where: { appointmentId }, select: { status: true } });
    const reason = payableReason({
      status: appt.status,
      currency: appt.service.currency,
      priceCents: appt.service.priceCents,
      paymentStatus: existing?.status,
    });
    if (reason) throw new HttpError(reason === 'already_paid' ? 409 : 400, 'This booking cannot be paid in the app.');

    const { priceCents, currency } = appt.service;
    const { freeMode, commissionPct } = await configService.get();
    const commissionCents = freeMode ? 0 : Math.round((priceCents * commissionPct) / 100);

    // Ensure a Mangopay payer for this customer (created lazily, then reused).
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, mangopayUserId: true },
    });
    let payerId = user.mangopayUserId;
    if (!payerId) {
      const parts = (user.fullName || 'Peto Customer').trim().split(/\s+/);
      payerId = await mangopay.createNaturalUser({
        firstName: parts[0] || 'Peto',
        lastName: parts.slice(1).join(' ') || parts[0] || 'Customer',
        email: user.email,
      });
      await prisma.user.update({ where: { id: userId }, data: { mangopayUserId: payerId } });
    }

    // Mangopay redirects here when done; /open bounces back into the app.
    const returnUrl = `${env.PUBLIC_WEB_URL}/open?to=${encodeURIComponent(`payment-result/${appointmentId}`)}`;
    const payin = await mangopay.createCardWebPayIn({
      authorId: payerId,
      amountCents: priceCents,
      currency: currency as (typeof MANGOPAY_CURRENCIES)[number],
      returnUrl,
      locale: normalizeLocale(locale),
    });

    const payment = await prisma.bookingPayment.upsert({
      where: { appointmentId },
      update: {
        status: 'pending', amountCents: priceCents, commissionCents, currency,
        provider: 'mangopay', providerPayInId: payin.id, redirectUrl: payin.redirectUrl,
        failureReason: null, userId, clinicId: appt.clinicId,
      },
      create: {
        appointmentId, clinicId: appt.clinicId, userId, amountCents: priceCents, commissionCents,
        currency, status: 'pending', provider: 'mangopay', providerPayInId: payin.id, redirectUrl: payin.redirectUrl,
      },
    });
    return { paymentId: payment.id, redirectUrl: payin.redirectUrl, status: payment.status };
  },

  /** Read the booking payment status, refreshing from Mangopay if still pending. */
  async getStatus(userId: string, appointmentId: string) {
    const payment = await prisma.bookingPayment.findFirst({ where: { appointmentId, userId } });
    if (!payment) return { status: null as string | null };
    if (payment.status === 'pending' && payment.providerPayInId && mangopayConfigured()) {
      try {
        const payin = await mangopay.getPayIn(payment.providerPayInId);
        await this.applyPayInStatus(payment.id, payin.Status, payin.ResultMessage);
      } catch {
        /* keep last-known status; the webhook is the source of truth */
      }
    }
    const fresh = await prisma.bookingPayment.findUniqueOrThrow({ where: { id: payment.id } });
    return { status: fresh.status, amountCents: fresh.amountCents, currency: fresh.currency, failureReason: fresh.failureReason };
  },

  /** Apply a Mangopay PayIn status to our record (idempotent); settle on success. */
  async applyPayInStatus(paymentId: string, mangopayStatus: string, message?: string) {
    const payment = await prisma.bookingPayment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.status === 'succeeded' || payment.status === 'failed') return;
    if (mangopayStatus === 'SUCCEEDED') {
      await prisma.bookingPayment.update({ where: { id: paymentId }, data: { status: 'succeeded', paidAt: new Date() } });
      await commissionService.settleInAppForAppointment(payment.appointmentId);
    } else if (mangopayStatus === 'FAILED') {
      await prisma.bookingPayment.update({ where: { id: paymentId }, data: { status: 'failed', failureReason: message ?? 'failed' } });
    }
  },

  /** Mangopay webhook: find the PayIn we created and apply its outcome. */
  async handleWebhook(eventType: string | undefined, resourceId: string | undefined) {
    if (!eventType || !resourceId || !eventType.startsWith('PAYIN_NORMAL_')) return;
    const payment = await prisma.bookingPayment.findFirst({ where: { providerPayInId: resourceId } });
    if (!payment) return;
    const status = eventType.endsWith('_SUCCEEDED') ? 'SUCCEEDED' : eventType.endsWith('_FAILED') ? 'FAILED' : null;
    if (status) await this.applyPayInStatus(payment.id, status);
  },
};
