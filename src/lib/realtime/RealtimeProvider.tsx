/**
 * Opens an authenticated Socket.IO connection per signed-in identity (a pet
 * owner and/or a clinic can both be active on one device) and folds incoming
 * events straight into the React Query cache, so chat and bookings update in
 * real time. Polling stays on as a long fallback for missed events / cold
 * reconnects.
 *
 * Mount once, inside QueryClientProvider.
 */
import React, { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { SERVER_BASE_URL } from '@/lib/config';
import { useAuthStore } from '@/store/authStore';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import i18n from '@/i18n';
import { showToast, type ToastAccent } from '@/components/feedback/toastStore';
import type { ChatThread } from '@/types';
import {
  RT,
  type MessageNewPayload,
  type MessageReadPayload,
  type MessageDeliveredPayload,
  type TypingPayload,
  type PresencePayload,
  type BookingPayload,
  type OrderPayload,
} from './events';
import { useRealtimeStore } from './realtimeStore';
import { registerSocket } from './socketRegistry';

/**
 * Map a real-time booking event to a localized in-app toast, shown only to the
 * side that didn't trigger it (the server already directs each event to the
 * other party). Tapping routes to the relevant screen.
 */
function bookingToast(role: Role, p: BookingPayload): void {
  const t = i18n.t.bind(i18n);
  const message =
    p.serviceName && p.petName
      ? t('toast.bookingSubtitle', { service: p.serviceName, pet: p.petName })
      : p.serviceName ?? p.petName ?? undefined;
  const goUser = () => router.push(`/appointment/${p.appointmentId}` as never);
  const goBiz = () => router.push('/(business)/bookings' as never);

  type Cfg = { title: string; icon: string; accent: ToastAccent; onPress: () => void };
  let cfg: Cfg | undefined;

  if (role === 'user') {
    const map: Partial<Record<NonNullable<BookingPayload['kind']>, Cfg>> = {
      confirmed:   { title: t('toast.confirmedTitle'),   icon: 'check-circle', accent: 'success', onPress: goUser },
      declined:    { title: t('toast.declinedTitle'),    icon: 'x-circle',     accent: 'warning', onPress: goUser },
      completed:   { title: t('toast.completedTitle'),   icon: 'check-circle', accent: 'success', onPress: goUser },
      new:         { title: t('toast.bookedTitle'),      icon: 'calendar',     accent: 'primary', onPress: goUser },
      rescheduled: { title: t('toast.rescheduledTitle'), icon: 'clock',        accent: 'primary', onPress: goUser },
    };
    cfg = p.kind ? map[p.kind] : undefined;
  } else {
    const map: Partial<Record<NonNullable<BookingPayload['kind']>, Cfg>> = {
      new:         { title: t('toast.newBookingTitle'),         icon: 'calendar', accent: 'primary', onPress: goBiz },
      cancelled:   { title: t('toast.canceledByCustomerTitle'), icon: 'x-circle', accent: 'warning', onPress: goBiz },
      rescheduled: { title: t('toast.rescheduledByCustomerTitle'), icon: 'clock', accent: 'primary', onPress: goBiz },
    };
    cfg = p.kind ? map[p.kind] : undefined;
  }
  if (!cfg) return;
  showToast({ title: cfg.title, message, icon: cfg.icon, accent: cfg.accent, onPress: cfg.onPress });
}

/** Map a real-time shop-order event to a localized toast for the right side. */
function orderToast(role: Role, p: OrderPayload): void {
  const t = i18n.t.bind(i18n);
  if (role === 'business') {
    const cancelled = p.kind === 'canceled';
    showToast({
      title: cancelled ? t('toast.orderCanceledByCustomer') : t('toast.newOrderTitle'),
      icon: 'shopping-bag',
      accent: cancelled ? 'warning' : 'primary',
      onPress: () => router.push('/(business)/orders' as never),
    });
    return;
  }
  const map: Record<string, { title: string; accent: ToastAccent }> = {
    confirmed:        { title: t('toast.orderConfirmedTitle'),    accent: 'success' },
    preparing:        { title: t('toast.orderPreparingTitle'),    accent: 'primary' },
    ready:            { title: t('toast.orderReadyTitle'),        accent: 'success' },
    out_for_delivery: { title: t('toast.orderOutForDeliveryTitle'), accent: 'primary' },
    fulfilled:        { title: t('toast.orderFulfilledTitle'),    accent: 'success' },
    canceled:         { title: t('toast.orderCanceledTitle'),     accent: 'warning' },
  };
  const cfg = p.kind ? map[p.kind] : undefined;
  if (!cfg) return;
  showToast({ title: cfg.title, icon: 'shopping-bag', accent: cfg.accent, onPress: () => router.push(`/order/${p.orderId}` as never) });
}

type Role = 'user' | 'business';

/**
 * Connect one identity's socket and wire its events to the query cache.
 * Returns a teardown that fully disposes the connection.
 */
function connect(token: string, role: Role, qc: QueryClient): () => void {
  // Namespace used by createChatHooks for this side.
  const ns = role === 'user' ? 'chat' : 'biz-chat';

  const socket: Socket = io(SERVER_BASE_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    timeout: 10_000,
  });

  const threadKey = (id: string) => [ns, 'thread', id] as const;
  const conversationsKey = [ns, 'conversations'] as const;

  if (__DEV__) {
    // eslint-disable-next-line no-console
    socket.on('connect', () => console.log(`[realtime:${role}] connected ${socket.id}`));
    // eslint-disable-next-line no-console
    socket.on('disconnect', (reason) => console.log(`[realtime:${role}] disconnected: ${reason}`));
    // eslint-disable-next-line no-console
    socket.on('connect_error', (err) => console.log(`[realtime:${role}] connect_error: ${err.message}`));
  }

  socket.on(RT.messageNew, ({ conversationId, message }: MessageNewPayload) => {
    qc.setQueryData<ChatThread>(threadKey(conversationId), (prev) => {
      if (!prev) return prev;
      // Already have the authoritative message: nothing to do.
      if (prev.messages.some((m) => m.id === message.id)) return prev;
      // Drop our own optimistic placeholder for this message, if present.
      const messages = prev.messages.filter(
        (m) =>
          !(
            m.id.startsWith('optimistic-') &&
            m.senderType === message.senderType &&
            m.body === message.body
          ),
      );
      return { ...prev, messages: [...messages, message] };
    });
    qc.invalidateQueries({ queryKey: conversationsKey });
    // If this message is from the other party, my device just received it:
    // ack delivery so the sender's ticks turn double.
    if (message.senderType !== role) {
      socket.emit(RT.deliverAck, { conversationId });
    }
  });

  // A message changed (reaction / edit / delete): replace it in the thread cache.
  socket.on(RT.messageUpdated, ({ conversationId, message }: MessageNewPayload) => {
    qc.setQueryData<ChatThread>(threadKey(conversationId), (prev) =>
      prev
        ? { ...prev, messages: prev.messages.map((m) => (m.id === message.id ? { ...m, ...message } : m)) }
        : prev,
    );
    qc.invalidateQueries({ queryKey: conversationsKey });
  });

  // The recipient's device received my messages: stamp delivered (double tick).
  socket.on(RT.messageDelivered, ({ conversationId, deliveredAt }: MessageDeliveredPayload) => {
    qc.setQueryData<ChatThread>(threadKey(conversationId), (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: prev.messages.map((m) =>
          m.senderType === role && !m.deliveredAt ? { ...m, deliveredAt } : m,
        ),
      };
    });
  });

  socket.on(RT.messageRead, ({ conversationId }: MessageReadPayload) => {
    // The other party read my messages: stamp their read receipts.
    qc.setQueryData<ChatThread>(threadKey(conversationId), (prev) => {
      if (!prev) return prev;
      const now = new Date().toISOString();
      return {
        ...prev,
        messages: prev.messages.map((m) =>
          m.senderType === role && !m.readAt
            ? { ...m, readAt: now, deliveredAt: m.deliveredAt ?? now }
            : m,
        ),
      };
    });
  });

  // Keep the bell inbox fresh for whichever side received the event.
  const refreshInbox = () =>
    qc.invalidateQueries({ queryKey: role === 'business' ? ['business-notifications-feed'] : ['notifications-feed'] });

  const onBooking = (payload?: BookingPayload) => {
    if (role === 'user') qc.invalidateQueries({ queryKey: ['appointments'] });
    else qc.invalidateQueries({ queryKey: ['business-bookings'] });
    refreshInbox();
    if (payload) bookingToast(role, payload);
  };
  socket.on(RT.bookingNew, onBooking);
  socket.on(RT.bookingUpdated, onBooking);

  socket.on(RT.orderNew, (payload?: OrderPayload) => {
    qc.invalidateQueries({ queryKey: ['business-orders'] });
    refreshInbox();
    if (payload) orderToast(role, payload);
  });
  socket.on(RT.orderUpdated, (payload?: OrderPayload) => {
    if (role === 'business') {
      qc.invalidateQueries({ queryKey: ['business-orders'] });
    } else {
      qc.invalidateQueries({ queryKey: ['orders'] });
      if (payload?.orderId) qc.invalidateQueries({ queryKey: ['order', payload.orderId] });
    }
    refreshInbox();
    if (payload) orderToast(role, payload);
  });

  // Typing: reflect the other party, auto-clearing if the stop event is lost.
  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  socket.on(RT.typing, ({ conversationId, typing }: TypingPayload) => {
    useRealtimeStore.getState().setTyping(conversationId, typing);
    const existing = typingTimers.get(conversationId);
    if (existing) clearTimeout(existing);
    if (typing) {
      typingTimers.set(
        conversationId,
        setTimeout(() => useRealtimeStore.getState().setTyping(conversationId, false), 5_000),
      );
    }
  });

  // Presence of conversation partners.
  socket.on(RT.presence, ({ kind, id, online }: PresencePayload) => {
    useRealtimeStore.getState().setPresence(kind, id, online);
  });

  // Make this socket available to chat inputs for emitting typing.
  registerSocket(role, socket);

  return () => {
    typingTimers.forEach((t) => clearTimeout(t));
    typingTimers.clear();
    registerSocket(role, null);
    socket.off();
    socket.disconnect();
  };
}

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const qc = useQueryClient();
  const userToken = useAuthStore((s) => s.accessToken);
  const businessToken = useBusinessAuthStore((s) => s.accessToken);

  // Pet-owner socket: re-established whenever the access token changes.
  useEffect(() => {
    if (!userToken) return;
    return connect(userToken, 'user', qc);
  }, [userToken, qc]);

  // Clinic socket: independent connection for the business identity.
  useEffect(() => {
    if (!businessToken) return;
    return connect(businessToken, 'business', qc);
  }, [businessToken, qc]);

  return <>{children}</>;
};
