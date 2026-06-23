import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { env } from '@/config/env';
import { configService } from '@/modules/config/config.service';
import { commissionService } from '@/modules/commissions/commission.service';
import { mangopay, mangopayConfigured, mangopaySupportsCurrency, MANGOPAY_CURRENCIES, type MangopayPreauth } from './mangopay';

const HOLDABLE_STATUSES = ['pending', 'confirmed'];
const SETTLED = ['held', 'captured', 'released', 'refunded'];

/** Why a booking can't be held in-app (null when it can). */
function holdableReason(args: { status: string; currency: string; priceCents: number; paymentStatus?: string | null }): string | null {
  if (!mangopayConfigured()) return 'not_configured';
  if (!mangopaySupportsCurrency(args.currency)) return 'currency_unsupported';
  if (args.priceCents <= 0) return 'no_amount';
  if (args.paymentStatus === 'held' || args.paymentStatus === 'captured') return 'already_paid';
  if (!HOLDABLE_STATUSES.includes(args.status)) return 'not_payable_status';
  return null;
}

/** Resolve (or lazily create) the customer's Mangopay payer id. */
async function payerMangopayId(userId: string): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, fullName: true, mangopayUserId: true },
  });
  if (user.mangopayUserId) return user.mangopayUserId;
  const parts = (user.fullName || 'Peto Customer').trim().split(/\s+/);
  const id = await mangopay.createNaturalUser({
    firstName: parts[0] || 'Peto',
    lastName: parts.slice(1).join(' ') || parts[0] || 'Customer',
    email: user.email,
  });
  await prisma.user.update({ where: { id: userId }, data: { mangopayUserId: id } });
  return id;
}

export const paymentsService = {
  /** Global availability of in-app payments. */
  config() {
    return { enabled: mangopayConfigured(), currencies: MANGOPAY_CURRENCIES };
  },

  /** Whether a booking can be held in-app, its amount, and the current status. */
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
    const reason = holdableReason({
      status: appt.status, currency: appt.service.currency,
      priceCents: appt.service.priceCents, paymentStatus: appt.payment?.status,
    });
    return {
      enabled: mangopayConfigured(),
      payable: reason === null,
      reason,
      amountCents: appt.service.priceCents,
      currency: appt.service.currency,
      status: appt.payment?.status ?? null,
      // Confirmed bookings are captured immediately; pending ones are only held.
      bookingConfirmed: appt.status === 'confirmed',
    };
  },

  /** Step 1: create a card registration so the app can tokenize the card. */
  async initCardRegistration(userId: string, appointmentId: string) {
    if (!mangopayConfigured()) throw new HttpError(503, 'In-app payments are not available.');
    const appt = await prisma.appointment.findFirst({
      where: { id: appointmentId, pet: { ownerId: userId } },
      select: { id: true, status: true, service: { select: { priceCents: true, currency: true } } },
    });
    if (!appt) throw new HttpError(404, 'Appointment not found');
    const existing = await prisma.bookingPayment.findUnique({ where: { appointmentId }, select: { status: true } });
    const reason = holdableReason({
      status: appt.status, currency: appt.service.currency,
      priceCents: appt.service.priceCents, paymentStatus: existing?.status,
    });
    if (reason) throw new HttpError(reason === 'already_paid' ? 409 : 400, 'This booking cannot be paid in the app.');

    const payerId = await payerMangopayId(userId);
    const reg = await mangopay.createCardRegistration({ userId: payerId, currency: appt.service.currency });
    return {
      registrationId: reg.Id,
      accessKey: reg.AccessKey,
      preregistrationData: reg.PreregistrationData,
      cardRegistrationUrl: reg.CardRegistrationURL,
      amountCents: appt.service.priceCents,
      currency: appt.service.currency,
    };
  },

  /**
   * Step 2: finalize the registration with the tokenized data and place the HOLD
   * (pre-authorization). Returns a 3DS redirect when the card needs it; otherwise
   * the hold is placed (and captured immediately if the booking is confirmed).
   */
  async authorize(userId: string, appointmentId: string, registrationId: string, registrationData: string) {
    if (!mangopayConfigured()) throw new HttpError(503, 'In-app payments are not available.');
    const appt = await prisma.appointment.findFirst({
      where: { id: appointmentId, pet: { ownerId: userId } },
      select: { id: true, clinicId: true, status: true, service: { select: { priceCents: true, currency: true } } },
    });
    if (!appt) throw new HttpError(404, 'Appointment not found');
    const { priceCents, currency } = appt.service;

    const reg = await mangopay.updateCardRegistration(registrationId, registrationData);
    if (!reg.CardId) throw new HttpError(400, reg.ResultMessage || 'Your card could not be saved. Please check the details.');

    const payerId = await payerMangopayId(userId);
    const returnUrl = `${env.PUBLIC_WEB_URL}/open?to=${encodeURIComponent(`payment-result/${appointmentId}`)}`;
    const preauth = await mangopay.createPreAuthorization({
      authorId: payerId, cardId: reg.CardId, amountCents: priceCents, currency, secureModeReturnUrl: returnUrl,
    });

    const { freeMode, commissionPct } = await configService.get();
    const commissionCents = freeMode ? 0 : Math.round((priceCents * commissionPct) / 100);

    await prisma.bookingPayment.upsert({
      where: { appointmentId },
      update: {
        providerPreauthId: preauth.Id, providerCardId: reg.CardId, amountCents: priceCents, commissionCents,
        currency, status: 'created', failureReason: null, redirectUrl: preauth.SecureModeRedirectURL ?? null,
        userId, clinicId: appt.clinicId,
      },
      create: {
        appointmentId, clinicId: appt.clinicId, userId, amountCents: priceCents, commissionCents, currency,
        status: 'created', provider: 'mangopay', providerPreauthId: preauth.Id, providerCardId: reg.CardId,
        redirectUrl: preauth.SecureModeRedirectURL ?? null,
      },
    });

    if (preauth.SecureModeNeeded && preauth.SecureModeRedirectURL) {
      return { status: 'requires_3ds' as const, redirectUrl: preauth.SecureModeRedirectURL };
    }
    await this.applyPreauthStatus(appointmentId, preauth);
    const fresh = await prisma.bookingPayment.findUniqueOrThrow({ where: { appointmentId }, select: { status: true } });
    return { status: fresh.status, redirectUrl: null };
  },

  /** Apply a resolved pre-auth to our record; capture immediately if confirmed. */
  async applyPreauthStatus(appointmentId: string, preauth: MangopayPreauth) {
    const payment = await prisma.bookingPayment.findUnique({ where: { appointmentId } });
    if (!payment || SETTLED.includes(payment.status)) return;
    if (preauth.Status === 'FAILED' || preauth.PaymentStatus === 'CANCELED' || preauth.PaymentStatus === 'EXPIRED') {
      await prisma.bookingPayment.update({ where: { appointmentId }, data: { status: 'failed', failureReason: preauth.ResultMessage ?? preauth.PaymentStatus } });
      return;
    }
    if (preauth.Status === 'SUCCEEDED' && preauth.PaymentStatus === 'WAITING') {
      await prisma.bookingPayment.update({ where: { appointmentId }, data: { status: 'held', heldAt: new Date() } });
      const appt = await prisma.appointment.findUnique({ where: { id: appointmentId }, select: { status: true } });
      if (appt?.status === 'confirmed') await this.captureForAppointment(appointmentId);
    }
  },

  /** Read the payment status, resolving a pending 3DS / hold from Mangopay. */
  async getStatus(userId: string, appointmentId: string) {
    const payment = await prisma.bookingPayment.findFirst({ where: { appointmentId, userId } });
    if (!payment) return { status: null as string | null };
    if (payment.status === 'created' && payment.providerPreauthId && mangopayConfigured()) {
      try {
        const pre = await mangopay.getPreAuthorization(payment.providerPreauthId);
        await this.applyPreauthStatus(appointmentId, pre);
      } catch { /* keep last-known status */ }
    }
    const fresh = await prisma.bookingPayment.findUniqueOrThrow({ where: { id: payment.id } });
    return { status: fresh.status, amountCents: fresh.amountCents, currency: fresh.currency, failureReason: fresh.failureReason };
  },

  // ── Lifecycle hooks (called from the booking state machine) ──────────────────

  /** Clinic confirmed -> capture the held funds and settle the commission. */
  async captureForAppointment(appointmentId: string): Promise<void> {
    if (!mangopayConfigured()) return;
    const payment = await prisma.bookingPayment.findUnique({ where: { appointmentId } });
    if (!payment || payment.status !== 'held' || !payment.providerPreauthId) return;
    try {
      const payer = await prisma.user.findUnique({ where: { id: payment.userId }, select: { mangopayUserId: true } });
      if (!payer?.mangopayUserId) return;
      const payin = await mangopay.capturePreauthorized({
        authorId: payer.mangopayUserId, preauthId: payment.providerPreauthId,
        amountCents: payment.amountCents, currency: payment.currency,
      });
      if (payin.Status === 'SUCCEEDED') {
        await prisma.bookingPayment.update({ where: { appointmentId }, data: { status: 'captured', providerPayInId: payin.Id, capturedAt: new Date() } });
        await commissionService.settleInAppForAppointment(appointmentId);
      } else {
        await prisma.bookingPayment.update({ where: { appointmentId }, data: { status: 'failed', failureReason: payin.ResultMessage ?? 'capture_failed' } });
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[payments] capture failed:', err);
    }
  },

  /** Clinic declined / hold expired -> release the hold (customer never charged). */
  async releaseForAppointment(appointmentId: string): Promise<void> {
    if (!mangopayConfigured()) return;
    const payment = await prisma.bookingPayment.findUnique({ where: { appointmentId } });
    if (!payment || payment.status !== 'held' || !payment.providerPreauthId) return;
    try {
      await mangopay.cancelPreAuthorization(payment.providerPreauthId);
      await prisma.bookingPayment.update({ where: { appointmentId }, data: { status: 'released', releasedAt: new Date() } });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[payments] release failed:', err);
    }
  },

  /**
   * A booking was cancelled: release the hold if it was only held, or refund +
   * reverse the commission if it had already been captured.
   */
  async onAppointmentCancelled(appointmentId: string): Promise<void> {
    if (!mangopayConfigured()) return;
    const payment = await prisma.bookingPayment.findUnique({ where: { appointmentId } });
    if (!payment) return;
    if (payment.status === 'held') return this.releaseForAppointment(appointmentId);
    if (payment.status !== 'captured' || !payment.providerPayInId) return;
    try {
      const payer = await prisma.user.findUnique({ where: { id: payment.userId }, select: { mangopayUserId: true } });
      if (!payer?.mangopayUserId) return;
      const refund = await mangopay.refundPayIn({ payInId: payment.providerPayInId, authorId: payer.mangopayUserId });
      await prisma.bookingPayment.update({ where: { appointmentId }, data: { status: 'refunded', providerRefundId: refund.Id, refundedAt: new Date() } });
      await commissionService.voidForAppointment(appointmentId);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[payments] refund failed:', err);
    }
  },

  /** Mangopay webhook: refresh a pre-authorization we created (defensive). */
  async handleWebhook(eventType: string | undefined, resourceId: string | undefined): Promise<void> {
    if (!eventType || !resourceId || !eventType.startsWith('PREAUTHORIZATION_')) return;
    const payment = await prisma.bookingPayment.findFirst({ where: { providerPreauthId: resourceId } });
    if (!payment) return;
    try {
      const pre = await mangopay.getPreAuthorization(resourceId);
      await this.applyPreauthStatus(payment.appointmentId, pre);
    } catch { /* ignore */ }
  },
};
