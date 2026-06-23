import * as WebBrowser from 'expo-web-browser';
import { api } from '@/lib/apiClient';
import { SERVER_BASE_URL } from '@/lib/config';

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
  status: 'created' | 'pending' | 'succeeded' | 'failed' | null;
}
export interface BookingPaymentStatus {
  status: 'created' | 'pending' | 'succeeded' | 'failed' | null;
  amountCents?: number;
  currency?: string;
  failureReason?: string | null;
}

/** Mangopay redirects the hosted page here when done; /open bounces to the app.
 *  openAuthSessionAsync dismisses the in-app browser when it hits this prefix. */
const RETURN_URL = `${SERVER_BASE_URL}/open`;

export const fetchPaymentsConfig = () => api.get<PaymentsConfig>('/payments/config');
export const fetchBookingPaymentInfo = (appointmentId: string) =>
  api.get<BookingPaymentInfo>(`/payments/bookings/${appointmentId}`);
export const fetchBookingPaymentStatus = (appointmentId: string) =>
  api.get<BookingPaymentStatus>(`/payments/bookings/${appointmentId}/status`);

export type CheckoutOutcome = 'returned' | 'dismissed' | 'unavailable';

/**
 * Drive the hosted-card checkout: create a Mangopay PayIn, open its page in an
 * in-app browser, and resolve when the customer returns. Success is confirmed by
 * the backend (webhook + status poll), not by this result, so the caller should
 * poll the booking status afterwards.
 */
export async function runBookingCheckout(appointmentId: string): Promise<CheckoutOutcome> {
  let redirectUrl = '';
  try {
    const res = await api.post<{ redirectUrl: string }>(`/payments/bookings/${appointmentId}/checkout`, {});
    redirectUrl = res.redirectUrl ?? '';
  } catch {
    return 'unavailable';
  }
  if (!redirectUrl) return 'unavailable';
  try {
    const result = await WebBrowser.openAuthSessionAsync(redirectUrl, RETURN_URL);
    return result.type === 'success' ? 'returned' : 'dismissed';
  } catch {
    return 'dismissed';
  }
}
