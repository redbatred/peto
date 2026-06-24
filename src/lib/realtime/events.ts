/**
 * Real-time event names + payloads. Mirror of server/src/realtime/events.ts.
 * Keep both in sync.
 */
import type { ChatMessage } from '@/types';

export const RT = {
  messageNew: 'message:new',
  messageUpdated: 'message:updated',
  messageDelivered: 'message:delivered',
  deliverAck: 'chat:delivered',
  messageRead: 'message:read',
  bookingNew: 'booking:new',
  bookingUpdated: 'booking:updated',
  orderNew: 'order:new',
  orderUpdated: 'order:updated',
  typing: 'typing',
  presence: 'presence',
} as const;

export interface TypingPayload {
  conversationId: string;
  typing: boolean;
  from: 'user' | 'clinic';
}

export interface PresencePayload {
  kind: 'user' | 'clinic';
  id: string;
  online: boolean;
}

export interface MessageNewPayload {
  conversationId: string;
  message: ChatMessage;
}

export interface MessageReadPayload {
  conversationId: string;
  readerSide: 'user' | 'business';
}

export interface MessageDeliveredPayload {
  conversationId: string;
  deliveredAt: string;
}

export type BookingToastKind =
  | 'new' | 'confirmed' | 'declined' | 'completed' | 'cancelled' | 'rescheduled' | 'updated';

export interface BookingPayload {
  appointmentId: string;
  /** Semantic event so the client can show a localized in-app toast. */
  kind?: BookingToastKind;
  petName?: string;
  serviceName?: string;
}

export interface OrderPayload {
  orderId: string;
  /** New order status for the customer-facing toast (confirmed/fulfilled/...). */
  kind?: string;
}
