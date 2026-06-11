/**
 * Socket.IO real-time layer.
 *
 * One server instance, authenticated on the handshake with the same JWT access
 * token the REST API uses. Each connection joins a room keyed by identity:
 *   - pet owners  -> `user:<userId>`
 *   - clinics     -> `clinic:<clinicId>`
 * Emitters target those rooms so an event reaches every device of one identity.
 *
 * All emit helpers are no-ops until `initRealtime` runs, so the test suite
 * (which never starts the socket server) and any non-HTTP context stay safe.
 */
import type { Server as HttpServer } from 'http';
import { Server as IOServer, type Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { prisma } from '@/prisma/client';
import { RT, type RtEvent } from './events';

interface SocketIdentity {
  kind: 'user' | 'business' | 'admin';
  userId?: string;
  clinicId?: string;
}

type Partner = { kind: 'user'; id: string } | { kind: 'clinic'; id: string };

let io: IOServer | null = null;

// In-memory presence: identity key -> number of live connections (multi-device).
const onlineUsers = new Map<string, number>();
const onlineClinics = new Map<string, number>();

const selfId = (i: SocketIdentity): string => (i.kind === 'user' ? i.userId! : i.clinicId!);
const isOnline = (p: Partner): boolean =>
  ((p.kind === 'user' ? onlineUsers : onlineClinics).get(p.id) ?? 0) > 0;

/** The other-side identities this one shares a conversation with. */
async function partnersOf(identity: SocketIdentity): Promise<Partner[]> {
  if (identity.kind === 'user') {
    const convos = await prisma.conversation.findMany({
      where: { userId: identity.userId },
      select: { clinicId: true },
    });
    return convos.map((c) => ({ kind: 'clinic', id: c.clinicId }));
  }
  const convos = await prisma.conversation.findMany({
    where: { clinicId: identity.clinicId },
    select: { userId: true },
  });
  return convos.map((c) => ({ kind: 'user', id: c.userId }));
}

function emitToPartner(p: Partner, event: RtEvent, payload: unknown): void {
  if (p.kind === 'user') emitToUser(p.id, event, payload);
  else emitToClinic(p.id, event, payload);
}

/**
 * Stamp `deliveredAt` on the messages this identity has received but not yet
 * acked (optionally scoped to one conversation), then tell each original sender
 * so their "delivered" (double tick) receipts update live.
 */
async function markDelivered(identity: SocketIdentity, conversationId?: string): Promise<void> {
  const incomingSender: 'user' | 'business' = identity.kind === 'user' ? 'business' : 'user';
  const scope =
    identity.kind === 'user'
      ? { conversation: { userId: identity.userId } }
      : { conversation: { clinicId: identity.clinicId } };
  const where = {
    ...scope,
    senderType: incomingSender,
    deliveredAt: null,
    ...(conversationId ? { conversationId } : {}),
  };

  const pending = await prisma.message
    .findMany({ where, select: { conversationId: true }, distinct: ['conversationId'] })
    .catch(() => [] as { conversationId: string }[]);
  if (!pending.length) return;

  const now = new Date();
  await prisma.message.updateMany({ where, data: { deliveredAt: now } }).catch(() => undefined);

  const convos = await prisma.conversation
    .findMany({
      where:  { id: { in: pending.map((p) => p.conversationId) } },
      select: { id: true, userId: true, clinicId: true },
    })
    .catch(() => [] as { id: string; userId: string; clinicId: string }[]);

  for (const c of convos) {
    const payload = { conversationId: c.id, deliveredAt: now.toISOString() };
    // Notify the original sender (the incoming side) so their ticks turn double.
    if (incomingSender === 'business') emitToClinic(c.clinicId, RT.messageDelivered, payload);
    else emitToUser(c.userId, RT.messageDelivered, payload);
  }
}

/** Verify the handshake token and resolve the caller's identity. */
function identify(token: string | undefined): SocketIdentity | null {
  if (!token) return null;
  // Admin tokens are signed with a separate secret and carry `adm: true`; they
  // join a single broadcast room and never touch presence/chat logic.
  if (env.ADMIN_JWT_SECRET) {
    try {
      const adm = jwt.verify(token, env.ADMIN_JWT_SECRET) as { sub: string; adm?: boolean };
      if (adm.adm) return { kind: 'admin', userId: adm.sub };
    } catch {
      /* fall through to app token verification */
    }
  }
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      sub: string;
      role?: string;
      clinicId?: string;
    };
    if (payload.role === 'business') {
      if (!payload.clinicId) return null;
      return { kind: 'business', userId: payload.sub, clinicId: payload.clinicId };
    }
    return { kind: 'user', userId: payload.sub };
  } catch {
    return null;
  }
}

export function initRealtime(server: HttpServer): IOServer {
  io = new IOServer(server, {
    cors: { origin: env.CORS_ORIGIN, credentials: true },
    // Trim idle/zombie connections promptly.
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  // Authenticate every connection on the handshake.
  io.use((socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ??
      (socket.handshake.headers?.authorization?.replace(/^Bearer /, '') as string | undefined);
    const identity = identify(token);
    if (!identity) return next(new Error('unauthorized'));
    (socket.data as { identity: SocketIdentity }).identity = identity;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const { identity } = socket.data as { identity: SocketIdentity };

    // Admins just listen on a shared broadcast room - no presence or chat wiring.
    if (identity.kind === 'admin') {
      socket.join('admin');
      return;
    }

    const selfKind: 'user' | 'clinic' = identity.kind === 'business' ? 'clinic' : 'user';
    const id = selfId(identity);
    socket.join(`${selfKind}:${id}`);

    // ---- Presence: mark online, notify partners, learn their state ----
    void (async () => {
      const map = selfKind === 'user' ? onlineUsers : onlineClinics;
      const before = map.get(id) ?? 0;
      map.set(id, before + 1);

      const partners = await partnersOf(identity).catch(() => [] as Partner[]);
      if (before === 0) {
        // I just came online: tell my conversation partners.
        for (const p of partners) emitToPartner(p, RT.presence, { kind: selfKind, id, online: true });
      }
      // Tell me which of my partners are currently online.
      for (const p of partners) {
        if (isOnline(p)) socket.emit(RT.presence, { kind: p.kind, id: p.id, online: true });
      }
    })();

    // I just connected: anything sent to me while offline is now delivered.
    void markDelivered(identity);

    // ---- Delivery ack: recipient received a thread's messages ----
    socket.on(RT.deliverAck, (raw: unknown) => {
      const payload = (raw ?? {}) as { conversationId?: string };
      void markDelivered(identity, payload.conversationId);
    });

    // ---- Typing relay (authorized to conversation participants) ----
    socket.on(RT.typing, (raw: unknown) => {
      void (async () => {
        const payload = (raw ?? {}) as { conversationId?: string; typing?: boolean };
        const conversationId = payload.conversationId;
        if (!conversationId) return;
        const convo = await prisma.conversation
          .findUnique({ where: { id: conversationId }, select: { userId: true, clinicId: true } })
          .catch(() => null);
        if (!convo) return;
        if (identity.kind === 'user' && convo.userId !== identity.userId) return;
        if (identity.kind === 'business' && convo.clinicId !== identity.clinicId) return;
        const body = { conversationId, typing: !!payload.typing, from: selfKind };
        if (identity.kind === 'user') emitToClinic(convo.clinicId, RT.typing, body);
        else emitToUser(convo.userId, RT.typing, body);
      })();
    });

    // ---- Presence: mark offline when the last device disconnects ----
    socket.on('disconnect', () => {
      void (async () => {
        const map = selfKind === 'user' ? onlineUsers : onlineClinics;
        const next = Math.max(0, (map.get(id) ?? 0) - 1);
        if (next === 0) {
          map.delete(id);
          const partners = await partnersOf(identity).catch(() => [] as Partner[]);
          for (const p of partners) emitToPartner(p, RT.presence, { kind: selfKind, id, online: false });
        } else {
          map.set(id, next);
        }
      })();
    });
  });

  return io;
}

/** Emit to every device of a pet owner. No-op if the socket server isn't up. */
export function emitToUser(userId: string, event: RtEvent, payload: unknown): void {
  io?.to(`user:${userId}`).emit(event, payload);
}

/** Emit to every device of a clinic. No-op if the socket server isn't up. */
export function emitToClinic(clinicId: string, event: RtEvent, payload: unknown): void {
  io?.to(`clinic:${clinicId}`).emit(event, payload);
}

/** Broadcast to every connected admin panel. No-op if the socket server isn't up. */
export function emitToAdmins(event: RtEvent, payload: unknown): void {
  io?.to('admin').emit(event, payload);
}

/** Snapshot of currently-online identities (read by the admin panel). */
export function getPresenceSnapshot(): { userIds: string[]; clinicIds: string[] } {
  return {
    userIds:   [...onlineUsers.keys()],
    clinicIds: [...onlineClinics.keys()],
  };
}
