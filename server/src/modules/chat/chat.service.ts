import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { notifyMessageUser, notifyMessageClinic } from '@/utils/notify';
import { emitToUser, emitToClinic } from '@/realtime/io';
import { RT } from '@/realtime/events';

type SenderType = 'user' | 'business';

type ReplyPreviewSource = {
  id: string;
  senderType: string;
  body: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
} | null;

/** Shape returned to clients for a single message. */
function serializeMessage(m: {
  id: string;
  conversationId: string;
  senderType: string;
  body: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  deliveredAt?: Date | null;
  readAt: Date | null;
  createdAt: Date;
  replyTo?: ReplyPreviewSource;
}) {
  return {
    id:             m.id,
    conversationId: m.conversationId,
    senderType:     m.senderType as SenderType,
    body:           m.body,
    mediaUrl:       m.mediaUrl ?? null,
    mediaType:      (m.mediaType as 'image' | 'video' | 'audio' | 'file' | null) ?? null,
    fileName:       m.fileName ?? null,
    fileSize:       m.fileSize ?? null,
    deliveredAt:    m.deliveredAt?.toISOString() ?? null,
    readAt:         m.readAt?.toISOString() ?? null,
    createdAt:      m.createdAt.toISOString(),
    replyTo:        m.replyTo
      ? {
          id:         m.replyTo.id,
          senderType: m.replyTo.senderType as SenderType,
          body:       m.replyTo.body,
          mediaUrl:   m.replyTo.mediaUrl ?? null,
          mediaType:  (m.replyTo.mediaType as 'image' | 'video' | 'audio' | null) ?? null,
        }
      : null,
  };
}

/** Include clause that pulls the quoted reply preview alongside a message. */
const REPLY_INCLUDE = {
  replyTo: { select: { id: true, senderType: true, body: true, mediaUrl: true, mediaType: true } },
} as const;

export const chatService = {
  /** Get-or-create the thread between a user and a clinic. */
  async getOrCreateConversation(userId: string, clinicId: string) {
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true } });
    if (!clinic) throw new HttpError(404, 'Clinic not found');

    const convo = await prisma.conversation.upsert({
      where:  { userId_clinicId: { userId, clinicId } },
      update: {},
      create: { userId, clinicId },
      include: { clinic: { select: { id: true, name: true, imageUrl: true, kind: true } } },
    });
    return convo;
  },

  /** Conversations for a pet owner, newest activity first, with unread counts. */
  async listForUser(userId: string) {
    const convos = await prisma.conversation.findMany({
      where:   { userId },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        clinic:   { select: { id: true, name: true, imageUrl: true, kind: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    const unreadByConvo = await prisma.message.groupBy({
      by:    ['conversationId'],
      where: { conversation: { userId }, senderType: 'business', readAt: null },
      _count: { _all: true },
    });
    const unreadMap = new Map(unreadByConvo.map((u) => [u.conversationId, u._count._all]));

    return convos.map((c) => ({
      id:            c.id,
      clinic:        c.clinic,
      lastMessage:   c.messages[0] ? serializeMessage(c.messages[0]) : null,
      lastMessageAt: c.lastMessageAt.toISOString(),
      unreadCount:   unreadMap.get(c.id) ?? 0,
    }));
  },

  /** Conversations for a clinic (business side), with customer + unread counts. */
  async listForClinic(clinicId: string) {
    const convos = await prisma.conversation.findMany({
      where:   { clinicId },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        user:     { select: { id: true, fullName: true, avatarUrl: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    const unreadByConvo = await prisma.message.groupBy({
      by:    ['conversationId'],
      where: { conversation: { clinicId }, senderType: 'user', readAt: null },
      _count: { _all: true },
    });
    const unreadMap = new Map(unreadByConvo.map((u) => [u.conversationId, u._count._all]));

    return convos.map((c) => ({
      id:            c.id,
      customer:      c.user,
      lastMessage:   c.messages[0] ? serializeMessage(c.messages[0]) : null,
      lastMessageAt: c.lastMessageAt.toISOString(),
      unreadCount:   unreadMap.get(c.id) ?? 0,
    }));
  },

  /**
   * Load a conversation a viewer is allowed to see, then return its messages.
   * Marks the *other* side's messages as read for this viewer.
   */
  async getMessages(conversationId: string, viewer: { userId?: string; clinicId?: string }) {
    const convo = await this.assertAccess(conversationId, viewer);

    // Mark incoming (other party's) messages as read.
    const incomingSender: SenderType = viewer.userId ? 'business' : 'user';
    const read = await prisma.message.updateMany({
      where: { conversationId, senderType: incomingSender, readAt: null },
      data:  { readAt: new Date() },
    });

    // Tell the sender their messages were just read so their "Read" receipts
    // update live (best-effort; no-op when the socket server is off).
    if (read.count > 0) {
      const readerSide: SenderType = viewer.userId ? 'user' : 'business';
      if (viewer.userId) emitToClinic(convo.clinicId, RT.messageRead, { conversationId, readerSide });
      else emitToUser(convo.userId, RT.messageRead, { conversationId, readerSide });
    }

    const messages = await prisma.message.findMany({
      where:   { conversationId },
      orderBy: { createdAt: 'asc' },
      include: REPLY_INCLUDE,
    });

    const block = await this.getBlock(convo.userId, convo.clinicId);
    const mySide: SenderType = viewer.userId ? 'user' : 'business';

    return {
      conversationId,
      clinic:   await prisma.clinic.findUnique({
        where:  { id: convo.clinicId },
        select: { id: true, name: true, imageUrl: true, kind: true },
      }),
      customer: await prisma.user.findUnique({
        where:  { id: convo.userId },
        select: { id: true, fullName: true, avatarUrl: true },
      }),
      blocked:     !!block,
      blockedByMe: block?.blockedBy === mySide,
      messages:    messages.map(serializeMessage),
    };
  },

  /** Post a message from either side; bumps the thread and notifies the recipient. */
  async sendMessage(
    conversationId: string,
    senderType: SenderType,
    body: string,
    viewer: { userId?: string; clinicId?: string },
    media?: { mediaUrl?: string; mediaType?: 'image' | 'video' | 'audio' | 'file'; fileName?: string; fileSize?: number; replyToId?: string },
  ) {
    const trimmed = body.trim();
    if (!trimmed && !media?.mediaUrl) throw new HttpError(400, 'Message cannot be empty');

    const convo = await this.assertAccess(conversationId, viewer);

    // Blocked conversations can't receive new messages from either side.
    const block = await this.getBlock(convo.userId, convo.clinicId);
    if (block) throw new HttpError(403, 'This conversation is blocked.');

    // A reply must point at a real message in this same thread.
    let replyToId: string | null = null;
    if (media?.replyToId) {
      const parent = await prisma.message.findFirst({
        where:  { id: media.replyToId, conversationId },
        select: { id: true },
      });
      if (parent) replyToId = parent.id;
    }

    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: {
          conversationId,
          senderType,
          body: trimmed,
          mediaUrl:  media?.mediaUrl ?? null,
          mediaType: media?.mediaType ?? null,
          fileName:  media?.fileName ?? null,
          fileSize:  media?.fileSize ?? null,
          replyToId,
        },
        include: REPLY_INCLUDE,
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        data:  { lastMessageAt: new Date() },
      }),
    ]);

    // Notify the recipient (best-effort).
    const preview = trimmed || (media?.mediaType === 'video' ? 'Sent a video' : media?.mediaType === 'audio' ? 'Voice message' : media?.mediaType === 'file' ? (media?.fileName ?? 'Document') : media?.mediaUrl ? 'Sent a photo' : 'New message');
    if (senderType === 'user') {
      const sender = await prisma.user.findUnique({ where: { id: convo.userId }, select: { fullName: true } });
      // `audience: 'business'` tells the app which credentials + chat endpoint to
      // use when the recipient replies straight from the notification. The
      // unread total drives the app-icon badge.
      const unread = await this.unreadCountForClinic(convo.clinicId);
      void notifyMessageClinic(
        convo.clinicId,
        sender?.fullName ?? 'New message',
        preview,
        { screen: 'chat', conversationId, audience: 'business' },
        unread,
      );
    } else {
      const clinic = await prisma.clinic.findUnique({ where: { id: convo.clinicId }, select: { name: true } });
      const unread = await this.unreadCountForUser(convo.userId);
      void notifyMessageUser(
        convo.userId,
        clinic?.name ?? 'New message',
        preview,
        { screen: 'chat', conversationId, audience: 'user' },
        unread,
      );
    }

    const serialized = serializeMessage(message);
    // Deliver the message to both parties in real time: the recipient, plus the
    // sender's own other devices. Best-effort; no-op when the socket server is off.
    emitToUser(convo.userId, RT.messageNew, { conversationId, message: serialized });
    emitToClinic(convo.clinicId, RT.messageNew, { conversationId, message: serialized });

    return serialized;
  },

  /** Total unread messages for a pet owner (drives their app-icon badge). */
  unreadCountForUser(userId: string): Promise<number> {
    return prisma.message.count({
      where: { conversation: { userId }, senderType: 'business', readAt: null },
    });
  },

  /** Total unread messages for a clinic (drives the business app-icon badge). */
  unreadCountForClinic(clinicId: string): Promise<number> {
    return prisma.message.count({
      where: { conversation: { clinicId }, senderType: 'user', readAt: null },
    });
  },

  /** Throws 403/404 unless the viewer (user or clinic) owns the conversation. */
  async assertAccess(conversationId: string, viewer: { userId?: string; clinicId?: string }) {
    const convo = await prisma.conversation.findUnique({
      where:  { id: conversationId },
      select: { id: true, userId: true, clinicId: true },
    });
    if (!convo) throw new HttpError(404, 'Conversation not found');
    if (viewer.userId && convo.userId !== viewer.userId) throw new HttpError(403, 'Forbidden');
    if (viewer.clinicId && convo.clinicId !== viewer.clinicId) throw new HttpError(403, 'Forbidden');
    return convo;
  },

  getBlock(userId: string, clinicId: string) {
    return prisma.block.findUnique({ where: { userId_clinicId: { userId, clinicId } } });
  },

  /** Block the other party in a conversation (idempotent). */
  async block(conversationId: string, viewer: { userId?: string; clinicId?: string }) {
    const convo = await this.assertAccess(conversationId, viewer);
    const blockedBy: SenderType = viewer.userId ? 'user' : 'business';
    await prisma.block.upsert({
      where:  { userId_clinicId: { userId: convo.userId, clinicId: convo.clinicId } },
      update: { blockedBy },
      create: { userId: convo.userId, clinicId: convo.clinicId, blockedBy },
    });
  },

  /** Unblock - only the side that placed the block may remove it. */
  async unblock(conversationId: string, viewer: { userId?: string; clinicId?: string }) {
    const convo = await this.assertAccess(conversationId, viewer);
    const mySide: SenderType = viewer.userId ? 'user' : 'business';
    const block = await this.getBlock(convo.userId, convo.clinicId);
    if (!block) return;
    if (block.blockedBy !== mySide) {
      throw new HttpError(403, 'This conversation was blocked by the other party.');
    }
    await prisma.block.delete({ where: { id: block.id } });
  },
};
