import * as WebBrowser from 'expo-web-browser';
import { api } from '@/lib/apiClient';
import { SERVER_BASE_URL } from '@/lib/config';

export type BookingPaymentStatus =
  | 'created' | 'held' | 'captured' | 'released' | 'refunded' | 'failed' | null;

export interface PaymentsConfig {
  enabled: boolean;
  currencies: string[];
}
export interface BookingPaymentInfo {
  enabled: boolean;
  payable: boolean;
  reason: string | null;
  amountCents: number;
  currency: string;
  status: BookingPaymentStatus;
  bookingConfirmed: boolean;
}
/** Card details the user types in; expiry as "MM/YY". */
export interface CardInput {
  number: string;
  expiry: string;
  cvc: string;
}

interface CardRegistration {
  registrationId: string;
  accessKey: string;
  preregistrationData: string;
  cardRegistrationUrl: string;
  amountCents: number;
  currency: string;
}

/** Mangopay returns the hosted page here after 3DS; /open bounces to the app. */
const RETURN_URL = `${SERVER_BASE_URL}/open`;

export const fetchPaymentsConfig = () => api.get<PaymentsConfig>('/payments/config');
export const fetchBookingPaymentInfo = (appointmentId: string) =>
  api.get<BookingPaymentInfo>(`/payments/bookings/${appointmentId}`);
export const fetchBookingPaymentStatus = (appointmentId: string) =>
  api.get<{ status: BookingPaymentStatus; failureReason?: string | null }>(`/payments/bookings/${appointmentId}/status`);

const initCardRegistration = (appointmentId: string) =>
  api.post<CardRegistration>(`/payments/bookings/${appointmentId}/card-registration`, {});

/** Tokenize the card directly with Mangopay (card data never touches our server). */
async function tokenizeCard(reg: CardRegistration, card: CardInput): Promise<string> {
  const body = new URLSearchParams({
    data: reg.preregistrationData,
    accessKeyRef: reg.accessKey,
    cardNumber: card.number.replace(/\s/g, ''),
    cardExpirationDate: card.expiry.replace(/\D/g, ''), // MMYY
    cardCvx: card.cvc.trim(),
  }).toString();
  const res = await fetch(reg.cardRegistrationUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const text = (await res.text()).trim();
  if (!text.startsWith('data=')) throw new Error('card_declined');
  return text; // pass the whole "data=..." string back as RegistrationData
}

const authorize = (appointmentId: string, registrationId: string, registrationData: string) =>
  api.post<{ status: string; redirectUrl: string | null }>(
    `/payments/bookings/${appointmentId}/authorize`,
    { registrationId, registrationData },
  );

/**
 * Full hold flow: register the card, tokenize it, place the pre-authorization,
 * run 3DS if the bank asks, and resolve to the final payment status (held =
 * money held until the clinic confirms, captured = charged).
 */
export async function holdBookingPayment(appointmentId: string, card: CardInput): Promise<BookingPaymentStatus> {
  const reg = await initCardRegistration(appointmentId);
  const registrationData = await tokenizeCard(reg, card);
  const auth = await authorize(appointmentId, reg.registrationId, registrationData);

  if (auth.status === 'requires_3ds' && auth.redirectUrl) {
    try {
      await WebBrowser.openAuthSessionAsync(auth.redirectUrl, RETURN_URL);
    } catch {
      /* user may have returned manually; fall through to polling */
    }
    for (let i = 0; i < 6; i++) {
      const s = await fetchBookingPaymentStatus(appointmentId);
      if (s.status && s.status !== 'created') return s.status;
      await new Promise((r) => setTimeout(r, 1500));
    }
    return 'created';
  }
  return auth.status as BookingPaymentStatus;
}
