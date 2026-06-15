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

import { SERVER_BASE_URL } from '@/lib/config';
import { useAuthStore } from '@/store/authStore';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import type { ChatThread } from '@/types';
import {
  RT,
  type MessageNewPayload,
  type MessageReadPayload,
  type MessageDeliveredPayload,
  type TypingPayload,
  type PresencePayload,
} from './events';
import { useRealtimeStore } from './realtimeStore';
import { registerSocket } from './socketRegistry';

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

  const onBooking = () => {
    if (role === 'user') qc.invalidateQueries({ queryKey: ['appointments'] });
    else qc.invalidateQueries({ queryKey: ['business-bookings'] });
  };
  socket.on(RT.bookingNew, onBooking);
  socket.on(RT.bookingUpdated, onBooking);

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
