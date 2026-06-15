/**
 * Factory that builds a set of chat react-query hooks bound to a specific API
 * client (consumer `api` or business `bizApi`) and a query-key namespace.
 *
 * Both the consumer and business chat features share identical data flow -
 * only the transport and the "me" side differ - so this keeps the logic in one
 * place (DRY) while letting each side stay strongly typed.
 */
import { useCallback, useEffect } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ChatMessage, ChatThread, ChatOlderPage } from '@/types';

interface ChatClient {
  get: <T>(endpoint: string) => Promise<T>;
  post: <T>(endpoint: string, body?: unknown) => Promise<T>;
  patch: <T>(endpoint: string, body?: unknown) => Promise<T>;
  delete: <T>(endpoint: string) => Promise<T>;
}

export type DeleteScope = 'everyone' | 'me';

/** Uploads a local media file, reporting progress, resolving to the remote URL. */
type UploadMediaFn = (
  localUri: string,
  mediaType: 'image' | 'video' | 'audio',
  onProgress: (fraction: number) => void,
) => Promise<string>;

/** Uploads a document/file, reporting progress, resolving to its url + metadata. */
type UploadFileFn = (
  localUri: string,
  name: string,
  mime: string,
  onProgress: (fraction: number) => void,
) => Promise<{ url: string; fileName: string; fileSize: number }>;

/** A picked document to send. */
export interface PickedFile {
  uri: string;
  name: string;
  mime: string;
  size: number;
}

/** A message can carry text, media, or both, and may quote an earlier one. */
export interface SendMessageVars {
  body?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio';
  /** The message being replied to (drives both the optimistic quote and replyToId). */
  replyTo?: ChatMessage | null;
}

/** Build the lightweight quoted-reply preview shown above a reply bubble. */
function toReplyPreview(m: ChatMessage | null | undefined): ChatMessage['replyTo'] {
  if (!m) return null;
  return {
    id: m.id,
    senderType: m.senderType,
    body: m.body,
    mediaUrl: m.mediaUrl ?? null,
    mediaType: m.mediaType ?? null,
  };
}

/**
 * Fallback poll interval. Real-time updates arrive over WebSocket
 * (RealtimeProvider); this slow poll only backstops missed events or a cold
 * reconnect, so it can be lazy.
 */
const LIVE_REFETCH_MS = 30_000;

export function createChatHooks<TConversation>(opts: {
  client: ChatClient;
  /** Base path, e.g. '/chat' or '/business/chat'. */
  basePath: string;
  /** Query-key namespace, e.g. 'chat' or 'biz-chat'. */
  keyPrefix: string;
  /** Which side "I" am - controls optimistic message authorship. */
  meSide: 'user' | 'business';
  /** Uploads media for this side (consumer vs business token). */
  uploadMedia: UploadMediaFn;
  /** Uploads documents/files for this side. */
  uploadFile: UploadFileFn;
}) {
  const { client, basePath, keyPrefix, meSide, uploadMedia, uploadFile } = opts;

  const conversationsKey = [keyPrefix, 'conversations'] as const;
  const threadKey = (id: string) => [keyPrefix, 'thread', id] as const;

  function useConversations() {
    return useQuery<TConversation[]>({
      queryKey: conversationsKey,
      queryFn: () => client.get<TConversation[]>(`${basePath}/conversations`),
      refetchInterval: LIVE_REFETCH_MS,
    });
  }

  function useThread(conversationId: string | undefined) {
    const qc = useQueryClient();
    const query = useQuery<ChatThread>({
      queryKey: threadKey(conversationId ?? 'none'),
      // paginate=1: load just the newest page; older pages stream in on scroll-up.
      queryFn: () => client.get<ChatThread>(`${basePath}/conversations/${conversationId}/messages?paginate=1`),
      enabled: !!conversationId,
      // No interval poll: a refetch only returns the newest page and would drop
      // older pages the user scrolled to. Realtime (socket) is the live channel;
      // the thread also refetches on mount/foreground.
      refetchInterval: false,
    });

    // Fetching a thread marks the other side's messages read on the server, so
    // refresh the conversations list to clear its unread count/badge. Without
    // this the badge lingers until the slow background poll.
    useEffect(() => {
      if (conversationId && query.isSuccess) {
        qc.invalidateQueries({ queryKey: conversationsKey });
      }
    }, [conversationId, query.isSuccess, query.dataUpdatedAt, qc]);

    return query;
  }

  function useSendMessage(conversationId: string) {
    const qc = useQueryClient();
    return useMutation<ChatMessage, Error, SendMessageVars>({
      mutationFn: (vars) =>
        client.post<ChatMessage>(`${basePath}/conversations/${conversationId}/messages`, {
          body: vars.body,
          mediaUrl: vars.mediaUrl,
          mediaType: vars.mediaType,
          replyToId: vars.replyTo?.id,
        }),
      onMutate: async (vars) => {
        await qc.cancelQueries({ queryKey: threadKey(conversationId) });
        const previous = qc.getQueryData<ChatThread>(threadKey(conversationId));
        const optimistic: ChatMessage = {
          id: `optimistic-${Date.now()}`,
          conversationId,
          senderType: meSide,
          body: vars.body?.trim() ?? '',
          mediaUrl: vars.mediaUrl ?? null,
          mediaType: vars.mediaType ?? null,
          readAt: null,
          createdAt: new Date().toISOString(),
          replyTo: toReplyPreview(vars.replyTo),
        };
        if (previous) {
          qc.setQueryData<ChatThread>(threadKey(conversationId), {
            ...previous,
            messages: [...previous.messages, optimistic],
          });
        }
        return { previous };
      },
      onError: (_err, _vars, ctx) => {
        const prev = (ctx as { previous?: ChatThread } | undefined)?.previous;
        if (prev) qc.setQueryData(threadKey(conversationId), prev);
      },
      onSettled: () => {
        qc.invalidateQueries({ queryKey: threadKey(conversationId) });
        qc.invalidateQueries({ queryKey: conversationsKey });
      },
    });
  }

  function useSetBlock(conversationId: string) {
    const qc = useQueryClient();
    return useMutation<void, Error, boolean>({
      // blocked=true → POST, blocked=false → DELETE
      mutationFn: (blocked) =>
        blocked
          ? client.post<void>(`${basePath}/conversations/${conversationId}/block`)
          : client.delete<void>(`${basePath}/conversations/${conversationId}/block`),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: threadKey(conversationId) });
        qc.invalidateQueries({ queryKey: conversationsKey });
      },
    });
  }

  /**
   * WhatsApp-style media send: drops an optimistic bubble into the thread
   * immediately (previewing the local file), streams real upload progress onto
   * it, then swaps in the server message when done, or marks it failed (with a
   * tap-to-retry) if the upload fails. Returns `sendMedia` (fire-and-forget) and
   * `retryMedia` for a failed bubble.
   */
  function useSendMediaMessage(conversationId: string) {
    const qc = useQueryClient();
    const key = threadKey(conversationId);

    const sendMedia = useCallback(
      (localUri: string, mediaType: 'image' | 'video' | 'audio', replyTo?: ChatMessage | null, caption?: string) => {
        const tempId = `uploading-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const captionText = caption?.trim() ?? '';

        const patch = (updates: Partial<ChatMessage>) =>
          qc.setQueryData<ChatThread>(key, (prev) =>
            prev
              ? { ...prev, messages: prev.messages.map((m) => (m.id === tempId ? { ...m, ...updates } : m)) }
              : prev,
          );

        const optimistic: ChatMessage = {
          id: tempId,
          conversationId,
          senderType: meSide,
          body: captionText,
          mediaUrl: localUri,
          mediaType,
          readAt: null,
          createdAt: new Date().toISOString(),
          replyTo: toReplyPreview(replyTo),
          uploadState: 'uploading',
          uploadProgress: 0,
        };
        qc.setQueryData<ChatThread>(key, (prev) =>
          prev ? { ...prev, messages: [...prev.messages, optimistic] } : prev,
        );

        let lastPct = -1;
        uploadMedia(localUri, mediaType, (fraction) => {
          const pct = Math.floor(fraction * 100);
          if (pct !== lastPct) {
            lastPct = pct;
            patch({ uploadProgress: fraction });
          }
        })
          .then(async (remoteUrl) => {
            const sent = await client.post<ChatMessage>(
              `${basePath}/conversations/${conversationId}/messages`,
              { mediaUrl: remoteUrl, mediaType, body: captionText, replyToId: replyTo?.id },
            );
            // Swap temp → server message, deduping against a realtime echo that
            // may already have inserted the same id.
            qc.setQueryData<ChatThread>(key, (prev) => {
              if (!prev) return prev;
              const withoutTemp = prev.messages.filter((m) => m.id !== tempId);
              const exists = withoutTemp.some((m) => m.id === sent.id);
              return { ...prev, messages: exists ? withoutTemp : [...withoutTemp, sent] };
            });
            qc.invalidateQueries({ queryKey: conversationsKey });
          })
          .catch(() => patch({ uploadState: 'failed' }));
      },
      [conversationId, qc, key],
    );

    const sendFile = useCallback(
      (file: PickedFile, replyTo?: ChatMessage | null) => {
        const tempId = `uploading-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const patch = (updates: Partial<ChatMessage>) =>
          qc.setQueryData<ChatThread>(key, (prev) =>
            prev ? { ...prev, messages: prev.messages.map((m) => (m.id === tempId ? { ...m, ...updates } : m)) } : prev,
          );

        const optimistic: ChatMessage = {
          id: tempId,
          conversationId,
          senderType: meSide,
          body: '',
          mediaUrl: file.uri,
          mediaType: 'file',
          fileName: file.name,
          fileSize: file.size,
          readAt: null,
          createdAt: new Date().toISOString(),
          replyTo: toReplyPreview(replyTo),
          uploadState: 'uploading',
          uploadProgress: 0,
        };
        qc.setQueryData<ChatThread>(key, (prev) =>
          prev ? { ...prev, messages: [...prev.messages, optimistic] } : prev,
        );

        let lastPct = -1;
        uploadFile(file.uri, file.name, file.mime, (fraction) => {
          const pct = Math.floor(fraction * 100);
          if (pct !== lastPct) { lastPct = pct; patch({ uploadProgress: fraction }); }
        })
          .then(async (uploaded) => {
            const sent = await client.post<ChatMessage>(
              `${basePath}/conversations/${conversationId}/messages`,
              { mediaUrl: uploaded.url, mediaType: 'file', fileName: uploaded.fileName, fileSize: uploaded.fileSize, replyToId: replyTo?.id },
            );
            qc.setQueryData<ChatThread>(key, (prev) => {
              if (!prev) return prev;
              const withoutTemp = prev.messages.filter((m) => m.id !== tempId);
              const exists = withoutTemp.some((m) => m.id === sent.id);
              return { ...prev, messages: exists ? withoutTemp : [...withoutTemp, sent] };
            });
            qc.invalidateQueries({ queryKey: conversationsKey });
          })
          .catch(() => patch({ uploadState: 'failed' }));
      },
      [conversationId, qc, key],
    );

    // Share a static location (no upload): optimistic bubble, then POST + reconcile.
    const sendLocation = useCallback(
      (latitude: number, longitude: number, replyTo?: ChatMessage | null) => {
        const tempId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const optimistic: ChatMessage = {
          id: tempId,
          conversationId,
          senderType: meSide,
          body: '',
          mediaType: 'location',
          latitude,
          longitude,
          readAt: null,
          createdAt: new Date().toISOString(),
          replyTo: toReplyPreview(replyTo),
        };
        qc.setQueryData<ChatThread>(key, (prev) =>
          prev ? { ...prev, messages: [...prev.messages, optimistic] } : prev,
        );
        client.post<ChatMessage>(`${basePath}/conversations/${conversationId}/messages`, {
          mediaType: 'location', latitude, longitude, replyToId: replyTo?.id,
        })
          .then((sent) => {
            qc.setQueryData<ChatThread>(key, (prev) => {
              if (!prev) return prev;
              const withoutTemp = prev.messages.filter((m) => m.id !== tempId);
              const exists = withoutTemp.some((m) => m.id === sent.id);
              return { ...prev, messages: exists ? withoutTemp : [...withoutTemp, sent] };
            });
            qc.invalidateQueries({ queryKey: conversationsKey });
          })
          .catch(() => {
            qc.setQueryData<ChatThread>(key, (prev) =>
              prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== tempId) } : prev,
            );
          });
      },
      [conversationId, qc, key],
    );

    const retryMedia = useCallback(
      (message: ChatMessage) => {
        // Only uploaded attachments can fail/retry; locations have no upload.
        if (!message.mediaUrl || !message.mediaType || message.mediaType === 'location') return;
        const mediaType = message.mediaType;
        qc.setQueryData<ChatThread>(key, (prev) =>
          prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== message.id) } : prev,
        );
        if (mediaType === 'file') {
          sendFile({ uri: message.mediaUrl, name: message.fileName ?? 'file', mime: '', size: message.fileSize ?? 0 });
        } else {
          sendMedia(message.mediaUrl, mediaType);
        }
      },
      [qc, key, sendMedia, sendFile],
    );

    return { sendMedia, sendFile, sendLocation, retryMedia };
  }

  /** Loads the next older page (infinite scroll up) and prepends it to the thread. */
  function useLoadOlder(conversationId: string) {
    const qc = useQueryClient();
    return useCallback(async () => {
      const cur = qc.getQueryData<ChatThread>(threadKey(conversationId));
      if (!cur?.hasMore || !cur.nextCursor) return;
      const page = await client.get<ChatOlderPage>(
        `${basePath}/conversations/${conversationId}/messages?before=${cur.nextCursor}`,
      );
      qc.setQueryData<ChatThread>(threadKey(conversationId), (prev) =>
        prev
          ? { ...prev, messages: [...page.messages, ...prev.messages], hasMore: page.hasMore, nextCursor: page.nextCursor }
          : prev,
      );
    }, [conversationId, qc]);
  }

  /** Per-message actions: react (toggle), edit, delete, star, forward. Optimistic. */
  function useMessageActions(conversationId: string) {
    const qc = useQueryClient();
    const base = `${basePath}/conversations/${conversationId}/messages`;
    const patch = (msgId: string, fn: (m: ChatMessage) => ChatMessage) =>
      qc.setQueryData<ChatThread>(threadKey(conversationId), (prev) =>
        prev ? { ...prev, messages: prev.messages.map((m) => (m.id === msgId ? fn(m) : m)) } : prev,
      );
    const refresh = () => qc.invalidateQueries({ queryKey: threadKey(conversationId) });

    const react = useCallback(async (msgId: string, emoji: string) => {
      patch(msgId, (m) => {
        const others = (m.reactions ?? []).filter((r) => r.senderType !== meSide);
        const mine = (m.reactions ?? []).find((r) => r.senderType === meSide);
        const next = !emoji || mine?.emoji === emoji ? others : [...others, { senderType: meSide, emoji }];
        return { ...m, reactions: next };
      });
      try { await client.post(`${base}/${msgId}/react`, { emoji }); } catch { refresh(); }
    }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

    const edit = useCallback(async (msgId: string, body: string) => {
      patch(msgId, (m) => ({ ...m, body: body.trim(), editedAt: new Date().toISOString() }));
      try { await client.patch(`${base}/${msgId}`, { body }); } catch { refresh(); }
    }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

    const remove = useCallback(async (msgId: string, scope: DeleteScope) => {
      if (scope === 'everyone') {
        patch(msgId, (m) => ({ ...m, deleted: true, body: '', mediaUrl: null, mediaType: null, fileName: null, fileSize: null, replyTo: null, reactions: [] }));
      } else {
        qc.setQueryData<ChatThread>(threadKey(conversationId), (prev) =>
          prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== msgId) } : prev,
        );
      }
      try { await client.delete(`${base}/${msgId}?scope=${scope}`); } catch { refresh(); }
      qc.invalidateQueries({ queryKey: conversationsKey });
    }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

    const star = useCallback(async (msgId: string, starred: boolean) => {
      patch(msgId, (m) => ({ ...m, starred }));
      try { await client.post(`${base}/${msgId}/star`, { starred }); } catch { refresh(); }
    }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

    const forward = useCallback(async (msgId: string, targetConversationId: string) => {
      await client.post(`${base}/${msgId}/forward`, { targetConversationId });
      qc.invalidateQueries({ queryKey: threadKey(targetConversationId) });
      qc.invalidateQueries({ queryKey: conversationsKey });
    }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

    return { react, edit, remove, star, forward };
  }

  /** Server-side body search within a thread; returns matching messages (newest first). */
  function useSearchMessages(conversationId: string) {
    return useCallback(async (q: string) => {
      if (!q.trim()) return [] as ChatMessage[];
      const res = await client.get<{ messages: ChatMessage[] }>(
        `${basePath}/conversations/${conversationId}/search?q=${encodeURIComponent(q)}`,
      );
      return res.messages;
    }, [conversationId]);
  }

  /**
   * Conversation-list actions: pin / mute / archive / mark-unread (setFlags) and
   * clear chat (clear). Optimistically patches the conversations cache, then
   * re-syncs from the server (which fixes the pinned-first ordering).
   */
  function useConversationActions() {
    const qc = useQueryClient();
    type ListRow = { id: string } & Partial<{
      pinned: boolean; muted: boolean; archived: boolean; markedUnread: boolean;
      unreadCount: number; lastMessage: unknown;
    }>;

    const setFlags = useCallback(async (
      conversationId: string,
      flags: { pinned?: boolean; muted?: boolean; archived?: boolean; unread?: boolean },
    ) => {
      const patch: Partial<ListRow> = {};
      if (flags.pinned   !== undefined) patch.pinned = flags.pinned;
      if (flags.muted    !== undefined) patch.muted = flags.muted;
      if (flags.archived !== undefined) patch.archived = flags.archived;
      if (flags.unread   !== undefined) patch.markedUnread = flags.unread;
      qc.setQueryData<ListRow[]>(conversationsKey, (prev) =>
        prev?.map((c) => (c.id === conversationId ? { ...c, ...patch } : c)),
      );
      try { await client.patch(`${basePath}/conversations/${conversationId}`, flags); }
      finally { qc.invalidateQueries({ queryKey: conversationsKey }); }
    }, [qc]);

    const clear = useCallback(async (conversationId: string) => {
      qc.setQueryData<ListRow[]>(conversationsKey, (prev) =>
        prev?.map((c) => (c.id === conversationId ? { ...c, lastMessage: null, unreadCount: 0, markedUnread: false } : c)),
      );
      try { await client.delete(`${basePath}/conversations/${conversationId}`); }
      finally {
        qc.invalidateQueries({ queryKey: conversationsKey });
        qc.invalidateQueries({ queryKey: threadKey(conversationId) });
      }
    }, [qc]);

    return { setFlags, clear };
  }

  /** This side's starred messages in a thread (loaded when the starred view opens). */
  function useStarredMessages(conversationId: string) {
    return useCallback(async () => {
      const res = await client.get<{ messages: ChatMessage[] }>(
        `${basePath}/conversations/${conversationId}/starred`,
      );
      return res.messages;
    }, [conversationId]);
  }

  return {
    conversationsKey,
    threadKey,
    useConversations,
    useThread,
    useSendMessage,
    useSendMediaMessage,
    useSetBlock,
    useLoadOlder,
    useMessageActions,
    useSearchMessages,
    useStarredMessages,
    useConversationActions,
  };
}
