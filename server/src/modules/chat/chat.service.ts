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

type ReactionRow = { senderType: string; emoji: string };

interface MessageRow {
  id: string;
  conversationId: string;
  senderType: string;
  body: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  deliveredAt?: Date | null;
  readAt: Date | null;
  createdAt: Date;
  editedAt?: Date | null;
  deletedAt?: Date | null;
  forwarded?: boolean;
  starredByUser?: boolean;
  starredByClinic?: boolean;
  reactions?: ReactionRow[];
  replyTo?: ReplyPreviewSource;
}

/** Shape returned to clients for a single message (viewer-aware for `starred`). */
function serializeMessage(m: MessageRow, viewerSide?: SenderType) {
  const deleted = !!m.deletedAt;
  return {
    id:             m.id,
    conversationId: m.conversationId,
    senderType:     m.senderType as SenderType,
    // A "deleted for everyone" message is returned as an empty tombstone.
    body:           deleted ? '' : m.body,
    mediaUrl:       deleted ? null : (m.mediaUrl ?? null),
    mediaType:      deleted ? null : ((m.mediaType as 'image' | 'video' | 'audio' | 'file' | 'location' | null) ?? null),
    fileName:       deleted ? null : (m.fileName ?? null),
    fileSize:       deleted ? null : (m.fileSize ?? null),
    latitude:       deleted ? null : (m.latitude ?? null),
    longitude:      deleted ? null : (m.longitude ?? null),
    deliveredAt:    m.deliveredAt?.toISOString() ?? null,
    readAt:         m.readAt?.toISOString() ?? null,
    createdAt:      m.createdAt.toISOString(),
    editedAt:       m.editedAt?.toISOString() ?? null,
    deleted,
    forwarded:      !!m.forwarded,
    starred:        viewerSide === 'user' ? !!m.starredByUser : viewerSide === 'business' ? !!m.starredByClinic : false,
    reactions:      deleted ? [] : (m.reactions ?? []).map((r) => ({ senderType: r.senderType as SenderType, emoji: r.emoji })),
    replyTo:        deleted || !m.replyTo
      ? null
      : {
          id:         m.replyTo.id,
          senderType: m.replyTo.senderType as SenderType,
          body:       m.replyTo.body,
          mediaUrl:   m.replyTo.mediaUrl ?? null,
          mediaType:  (m.replyTo.mediaType as 'image' | 'video' | 'audio' | null) ?? null,
        },
  };
}

/** Include clause that pulls the quoted reply preview + reactions alongside a message. */
const MESSAGE_INCLUDE = {
  replyTo: { select: { id: true, senderType: true, body: true, mediaUrl: true, mediaType: true } },
  reactions: { select: { senderType: true, emoji: true } },
} as const;
// Back-compat alias (sendMessage etc. include the reply preview + reactions).
const REPLY_INCLUDE = MESSAGE_INCLUDE;

/** Pinned conversations float to the top; the rest keep newest-activity order. */
function sortConversations<T extends { pinned: boolean; lastMessageAt: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.lastMessageAt.localeCompare(a.lastMessageAt);
  });
}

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

  /** Conversations for a pet owner, pinned-first then newest, with unread counts. */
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

    const rows = convos.map((c) => {
      // A "cleared" chat hides its preview until a newer message arrives.
      const last = c.messages[0];
      const visibleLast = last && (!c.clearedAtUser || last.createdAt > c.clearedAtUser) ? last : null;
      return {
        id:            c.id,
        clinic:        c.clinic,
        lastMessage:   visibleLast ? serializeMessage(visibleLast) : null,
        lastMessageAt: c.lastMessageAt.toISOString(),
        unreadCount:   unreadMap.get(c.id) ?? 0,
        pinned:        c.pinnedByUser,
        muted:         c.mutedByUser,
        archived:      c.archivedByUser,
        markedUnread:  c.unreadByUser,
      };
    });
    return sortConversations(rows);
  },

  /** Conversations for a clinic (business side), pinned-first then newest. */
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

    const rows = convos.map((c) => {
      const last = c.messages[0];
      const visibleLast = last && (!c.clearedAtClinic || last.createdAt > c.clearedAtClinic) ? last : null;
      return {
        id:            c.id,
        customer:      c.user,
        lastMessage:   visibleLast ? serializeMessage(visibleLast) : null,
        lastMessageAt: c.lastMessageAt.toISOString(),
        unreadCount:   unreadMap.get(c.id) ?? 0,
        pinned:        c.pinnedByClinic,
        muted:         c.mutedByClinic,
        archived:      c.archivedByClinic,
        markedUnread:  c.unreadByClinic,
      };
    });
    return sortConversations(rows);
  },

  /**
   * Load a conversation a viewer is allowed to see, then return its messages.
   * Marks the *other* side's messages as read for this viewer.
   */
  async getMessages(
    conversationId: string,
    viewer: { userId?: string; clinicId?: string },
    opts?: { paginate?: boolean },
  ) {
    const convo = await this.assertAccess(conversationId, viewer);

    // Mark incoming (other party's) messages as read.
    const incomingSender: SenderType = viewer.userId ? 'business' : 'user';
    // Capture the unread boundary BEFORE marking read, for the "unread" divider.
    const firstUnread = await prisma.message.findFirst({
      where:   { conversationId, senderType: incomingSender, readAt: null },
      orderBy: { createdAt: 'asc' },
      select:  { id: true },
    });
    const read = await prisma.message.updateMany({
      where: { conversationId, senderType: incomingSender, readAt: null },
      data:  { readAt: new Date() },
    });

    // Opening the thread also clears any "mark as unread" override for this side.
    const mySide: SenderType = viewer.userId ? 'user' : 'business';
    const unreadFlag = mySide === 'user' ? { unreadByUser: false } : { unreadByClinic: false };
    await prisma.conversation.update({ where: { id: conversationId }, data: unreadFlag });

    // Tell the sender their messages were just read so their "Read" receipts
    // update live (best-effort; no-op when the socket server is off).
    if (read.count > 0) {
      const readerSide: SenderType = viewer.userId ? 'user' : 'business';
      if (viewer.userId) emitToClinic(convo.clinicId, RT.messageRead, { conversationId, readerSide });
      else emitToUser(convo.userId, RT.messageRead, { conversationId, readerSide });
    }

    // A "cleared" chat only shows messages newer than the clear point for this side.
    const clearedAt = mySide === 'user' ? convo.clearedAtUser : convo.clearedAtClinic;
    // Pagination is opt-in (`?paginate=1`) so older app builds that expect the
    // FULL message list keep working; the updated client opts in for infinite scroll.
    let messages, hasMore = false, nextCursor: string | null = null;
    if (opts?.paginate) {
      ({ messages, hasMore, nextCursor } = await this.loadPage(conversationId, mySide, undefined, clearedAt));
    } else {
      const hiddenFilter = mySide === 'user' ? { hiddenForUser: false } : { hiddenForClinic: false };
      const rows = await prisma.message.findMany({
        where:   { conversationId, ...hiddenFilter, ...(clearedAt ? { createdAt: { gt: clearedAt } } : {}) },
        orderBy: { createdAt: 'asc' },
        include: MESSAGE_INCLUDE,
      });
      messages = rows.map((m) => serializeMessage(m, mySide));
    }
    const block = await this.getBlock(convo.userId, convo.clinicId);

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
      messages,
      hasMore,
      nextCursor,
      firstUnreadId: firstUnread?.id ?? null,
    };
  },

  /** Older page of a thread (infinite scroll up). `before` = oldest loaded id. */
  async getOlderMessages(
    conversationId: string,
    viewer: { userId?: string; clinicId?: string },
    before: string,
  ) {
    const convo = await this.assertAccess(conversationId, viewer);
    const mySide: SenderType = viewer.userId ? 'user' : 'business';
    const clearedAt = mySide === 'user' ? convo.clearedAtUser : convo.clearedAtClinic;
    return this.loadPage(conversationId, mySide, before, clearedAt);
  },

  /**
   * Cursor-paginated page of a thread, newest-last (ascending). Hides messages
   * the viewer deleted "for me". Uses Prisma's negative-take cursor pagination:
   * without a cursor it returns the newest page; with one, the page just older.
   */
  async loadPage(conversationId: string, mySide: SenderType, before?: string, clearedAt?: Date | null) {
    const PAGE = 30;
    const hiddenFilter = mySide === 'user' ? { hiddenForUser: false } : { hiddenForClinic: false };
    const rows = await prisma.message.findMany({
      where:   { conversationId, ...hiddenFilter, ...(clearedAt ? { createdAt: { gt: clearedAt } } : {}) },
      orderBy: { createdAt: 'asc' },
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
      take:    -(PAGE + 1), // one extra (the oldest) signals there's more before it
      include: MESSAGE_INCLUDE,
    });
    const hasMore = rows.length > PAGE;
    const page = hasMore ? rows.slice(1) : rows;
    return {
      messages:   page.map((m) => serializeMessage(m, mySide)),
      hasMore,
      nextCursor: page.length > 0 ? page[0].id : null,
    };
  },

  /** Post a message from either side; bumps the thread and notifies the recipient. */
  async sendMessage(
    conversationId: string,
    senderType: SenderType,
    body: string,
    viewer: { userId?: string; clinicId?: string },
    media?: { mediaUrl?: string; mediaType?: 'image' | 'video' | 'audio' | 'file' | 'location'; fileName?: string; fileSize?: number; latitude?: number; longitude?: number; replyToId?: string; forwarded?: boolean },
  ) {
    const trimmed = body.trim();
    const isLocation = media?.mediaType === 'location' && media.latitude != null && media.longitude != null;
    if (!trimmed && !media?.mediaUrl && !isLocation) throw new HttpError(400, 'Message cannot be empty');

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
          latitude:  media?.latitude ?? null,
          longitude: media?.longitude ?? null,
          forwarded: media?.forwarded ?? false,
          replyToId,
        },
        include: REPLY_INCLUDE,
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        // Bump activity and pull the chat out of the recipient's archive (WhatsApp
        // un-archives a conversation when a new message arrives).
        data:  {
          lastMessageAt: new Date(),
          ...(senderType === 'user' ? { archivedByClinic: false } : { archivedByUser: false }),
        },
      }),
    ]);

    // Notify the recipient (best-effort), unless they muted this conversation.
    const preview = trimmed || (media?.mediaType === 'video' ? 'Sent a video' : media?.mediaType === 'audio' ? 'Voice message' : media?.mediaType === 'file' ? (media?.fileName ?? 'Document') : media?.mediaType === 'location' ? 'Shared a location' : media?.mediaUrl ? 'Sent a photo' : 'New message');
    if (senderType === 'user' && !convo.mutedByClinic) {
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
    } else if (senderType === 'business' && !convo.mutedByUser) {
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

  /** Re-serialize a message and push it to both sides so edits/reactions/deletes update live. */
  async emitMessageUpdate(conversationId: string, messageId: string) {
    const convo = await prisma.conversation.findUnique({
      where: { id: conversationId }, select: { userId: true, clinicId: true },
    });
    if (!convo) return;
    const m = await prisma.message.findUnique({ where: { id: messageId }, include: MESSAGE_INCLUDE });
    if (!m) return;
    emitToUser(convo.userId, RT.messageUpdated, { conversationId, message: serializeMessage(m, 'user') });
    emitToClinic(convo.clinicId, RT.messageUpdated, { conversationId, message: serializeMessage(m, 'business') });
  },

  /** Toggle this side's emoji reaction (one per side; re-tapping the same emoji clears it). */
  async reactToMessage(
    conversationId: string, messageId: string, senderType: SenderType, emoji: string,
    viewer: { userId?: string; clinicId?: string },
  ) {
    await this.assertAccess(conversationId, viewer);
    const msg = await prisma.message.findFirst({ where: { id: messageId, conversationId }, select: { id: true } });
    if (!msg) throw new HttpError(404, 'Message not found');
    const existing = await prisma.messageReaction.findUnique({
      where: { messageId_senderType: { messageId, senderType } },
    });
    if (!emoji || existing?.emoji === emoji) {
      await prisma.messageReaction.deleteMany({ where: { messageId, senderType } });
    } else {
      await prisma.messageReaction.upsert({
        where:  { messageId_senderType: { messageId, senderType } },
        create: { messageId, senderType, emoji },
        update: { emoji },
      });
    }
    await this.emitMessageUpdate(conversationId, messageId);
    return { ok: true };
  },

  /** Edit own text message (no media); stamps editedAt. */
  async editMessage(
    conversationId: string, messageId: string, senderType: SenderType, body: string,
    viewer: { userId?: string; clinicId?: string },
  ) {
    await this.assertAccess(conversationId, viewer);
    const trimmed = body.trim();
    if (!trimmed) throw new HttpError(400, 'Message cannot be empty');
    const msg = await prisma.message.findFirst({ where: { id: messageId, conversationId } });
    if (!msg) throw new HttpError(404, 'Message not found');
    if (msg.senderType !== senderType) throw new HttpError(403, 'You can only edit your own messages');
    if (msg.deletedAt) throw new HttpError(400, 'Message was deleted');
    if (msg.mediaUrl) throw new HttpError(400, 'Only text messages can be edited');
    await prisma.message.update({ where: { id: messageId }, data: { body: trimmed, editedAt: new Date() } });
    await this.emitMessageUpdate(conversationId, messageId);
    return { ok: true };
  },

  /** Delete: 'everyone' clears content (own only); 'me' hides it for this side only. */
  async deleteMessage(
    conversationId: string, messageId: string, senderType: SenderType, scope: 'everyone' | 'me',
    viewer: { userId?: string; clinicId?: string },
  ) {
    await this.assertAccess(conversationId, viewer);
    const msg = await prisma.message.findFirst({ where: { id: messageId, conversationId } });
    if (!msg) throw new HttpError(404, 'Message not found');
    if (scope === 'everyone') {
      if (msg.senderType !== senderType) throw new HttpError(403, 'You can only delete your own messages for everyone');
      await prisma.message.update({
        where: { id: messageId },
        data:  { deletedAt: new Date(), body: '', mediaUrl: null, mediaType: null, fileName: null, fileSize: null, replyToId: null },
      });
      await prisma.messageReaction.deleteMany({ where: { messageId } });
      await this.emitMessageUpdate(conversationId, messageId);
    } else if (senderType === 'user') {
      await prisma.message.update({ where: { id: messageId }, data: { hiddenForUser: true } });
    } else {
      await prisma.message.update({ where: { id: messageId }, data: { hiddenForClinic: true } });
    }
    return { ok: true };
  },

  /** Forward a message into another of the viewer's conversations (with a "Forwarded" tag). */
  async forwardMessage(
    messageId: string, targetConversationId: string, senderType: SenderType,
    viewer: { userId?: string; clinicId?: string },
  ) {
    await this.assertAccess(targetConversationId, viewer);
    const src = await prisma.message.findUnique({ where: { id: messageId } });
    if (!src || src.deletedAt) throw new HttpError(404, 'Message not found');
    const srcConvo = await prisma.conversation.findUnique({
      where: { id: src.conversationId }, select: { userId: true, clinicId: true },
    });
    if (!srcConvo) throw new HttpError(404, 'Message not found');
    if (viewer.userId && srcConvo.userId !== viewer.userId) throw new HttpError(403, 'Forbidden');
    if (viewer.clinicId && srcConvo.clinicId !== viewer.clinicId) throw new HttpError(403, 'Forbidden');
    // Reuse sendMessage so the thread bump + notification + sockets all fire.
    return this.sendMessage(targetConversationId, senderType, src.body, viewer, {
      mediaUrl:  src.mediaUrl ?? undefined,
      mediaType: (src.mediaType as 'image' | 'video' | 'audio' | 'file' | 'location' | undefined) ?? undefined,
      fileName:  src.fileName ?? undefined,
      fileSize:  src.fileSize ?? undefined,
      latitude:  src.latitude ?? undefined,
      longitude: src.longitude ?? undefined,
      forwarded: true,
    });
  },

  /** Star / unstar a message for this side. */
  async setStar(
    conversationId: string, messageId: string, senderType: SenderType, starred: boolean,
    viewer: { userId?: string; clinicId?: string },
  ) {
    await this.assertAccess(conversationId, viewer);
    const msg = await prisma.message.findFirst({ where: { id: messageId, conversationId }, select: { id: true } });
    if (!msg) throw new HttpError(404, 'Message not found');
    if (senderType === 'user') {
      await prisma.message.update({ where: { id: messageId }, data: { starredByUser: starred } });
    } else {
      await prisma.message.update({ where: { id: messageId }, data: { starredByClinic: starred } });
    }
    return { ok: true };
  },

  /** Case-insensitive body search within a conversation (newest first). */
  async searchMessages(
    conversationId: string, viewer: { userId?: string; clinicId?: string }, q: string,
  ) {
    await this.assertAccess(conversationId, viewer);
    const mySide: SenderType = viewer.userId ? 'user' : 'business';
    const hiddenFilter = mySide === 'user' ? { hiddenForUser: false } : { hiddenForClinic: false };
    const term = q.trim();
    if (!term) return { messages: [] };
    const rows = await prisma.message.findMany({
      where:   { conversationId, ...hiddenFilter, deletedAt: null, body: { contains: term, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      take:    50,
      include: MESSAGE_INCLUDE,
    });
    return { messages: rows.map((m) => serializeMessage(m, mySide)) };
  },

  /** This side's starred messages in a conversation (newest first). */
  async getStarredMessages(
    conversationId: string, viewer: { userId?: string; clinicId?: string },
  ) {
    await this.assertAccess(conversationId, viewer);
    const mySide: SenderType = viewer.userId ? 'user' : 'business';
    const hiddenFilter = mySide === 'user' ? { hiddenForUser: false } : { hiddenForClinic: false };
    const starFilter = mySide === 'user' ? { starredByUser: true } : { starredByClinic: true };
    const rows = await prisma.message.findMany({
      where:   { conversationId, ...hiddenFilter, ...starFilter, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take:    100,
      include: MESSAGE_INCLUDE,
    });
    return { messages: rows.map((m) => serializeMessage(m, mySide)) };
  },

  /** Set this side's conversation-list flags (pin / mute / archive / mark-unread). */
  async setConversationFlags(
    conversationId: string,
    viewer: { userId?: string; clinicId?: string },
    flags: { pinned?: boolean; muted?: boolean; archived?: boolean; unread?: boolean },
  ) {
    await this.assertAccess(conversationId, viewer);
    const isUser = !!viewer.userId;
    const data: Record<string, boolean> = {};
    if (flags.pinned   !== undefined) data[isUser ? 'pinnedByUser'   : 'pinnedByClinic']   = flags.pinned;
    if (flags.muted    !== undefined) data[isUser ? 'mutedByUser'    : 'mutedByClinic']    = flags.muted;
    if (flags.archived !== undefined) data[isUser ? 'archivedByUser' : 'archivedByClinic'] = flags.archived;
    if (flags.unread   !== undefined) data[isUser ? 'unreadByUser'   : 'unreadByClinic']   = flags.unread;
    if (Object.keys(data).length > 0) {
      await prisma.conversation.update({ where: { id: conversationId }, data });
    }
    // "Mark as read" (unread:false) also clears any real unread count.
    if (flags.unread === false) {
      const incomingSender: SenderType = isUser ? 'business' : 'user';
      await prisma.message.updateMany({
        where: { conversationId, senderType: incomingSender, readAt: null },
        data:  { readAt: new Date() },
      });
    }
    return { ok: true };
  },

  /** Clear/delete the chat for this side: hides current history + resets unread. */
  async clearConversation(conversationId: string, viewer: { userId?: string; clinicId?: string }) {
    await this.assertAccess(conversationId, viewer);
    const isUser = !!viewer.userId;
    const incomingSender: SenderType = isUser ? 'business' : 'user';
    await prisma.$transaction([
      prisma.conversation.update({
        where: { id: conversationId },
        data: isUser
          ? { clearedAtUser: new Date(), unreadByUser: false }
          : { clearedAtClinic: new Date(), unreadByClinic: false },
      }),
      // Marking incoming messages read keeps the unread badge consistent after a clear.
      prisma.message.updateMany({
        where: { conversationId, senderType: incomingSender, readAt: null },
        data:  { readAt: new Date() },
      }),
    ]);
    return { ok: true };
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
      select: {
        id: true, userId: true, clinicId: true,
        mutedByUser: true, mutedByClinic: true,
        clearedAtUser: true, clearedAtClinic: true,
      },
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
