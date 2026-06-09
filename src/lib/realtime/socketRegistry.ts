/**
 * Holds the live sockets so non-provider code (e.g. a chat input) can emit
 * client→server events like typing. RealtimeProvider registers/unregisters them.
 */
import type { Socket } from 'socket.io-client';

const sockets: { user?: Socket; business?: Socket } = {};

export function registerSocket(role: 'user' | 'business', socket: Socket | null): void {
  if (socket) sockets[role] = socket;
  else delete sockets[role];
}

/** Tell the other party in a conversation that I started/stopped typing. */
export function emitTyping(role: 'user' | 'business', conversationId: string, typing: boolean): void {
  sockets[role]?.emit('typing', { conversationId, typing });
}
