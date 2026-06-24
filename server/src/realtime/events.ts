/**
 * Real-time event names shared between server emitters and the app client.
 * Keep this list in sync with the frontend copy (src/lib/realtime/events.ts).
 */
export const RT = {
  /** A new chat message was created. Payload: { conversationId, message } */
  messageNew: 'message:new',
  /** A message changed (reaction / edit / delete). Payload: { conversationId, message } */
  messageUpdated: 'message:updated',
  /** The recipient's device received messages in a thread. Payload: { conversationId, deliveredAt } */
  messageDelivered: 'message:delivered',
  /** A recipient acks receipt of a thread's messages (client -> server). Payload: { conversationId? } */
  deliverAck: 'chat:delivered',
  /** The other party read messages in a thread. Payload: { conversationId, readerSide } */
  messageRead: 'message:read',
  /** A booking/appointment was created. Payload: { appointmentId } */
  bookingNew: 'booking:new',
  /** A booking/appointment changed (status/cancel). Payload: { appointmentId } */
  bookingUpdated: 'booking:updated',
  /** A shop order was placed. Payload: { orderId } */
  orderNew: 'order:new',
  /** A shop order changed status. Payload: { orderId, kind } */
  orderUpdated: 'order:updated',
  /** Typing indicator in a thread. Payload: { conversationId, typing, from } */
  typing: 'typing',
  /** An identity came online or went offline. Payload: { kind, id, online } */
  presence: 'presence',
  /** Platform activity for the admin panel. Payload: { type, title, body, url } */
  adminEvent: 'admin:event',
} as const;

export type RtEvent = (typeof RT)[keyof typeof RT];
