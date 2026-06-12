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
import type { ChatMessage, ChatThread } from '@/types';

interface ChatClient {
  get: <T>(endpoint: string) => Promise<T>;
  post: <T>(endpoint: string, body?: unknown) => Promise<T>;
  delete: <T>(endpoint: string) => Promise<T>;
}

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
      queryFn: () => client.get<ChatThread>(`${basePath}/conversations/${conversationId}/messages`),
      enabled: !!conversationId,
      refetchInterval: LIVE_REFETCH_MS,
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
      (localUri: string, mediaType: 'image' | 'video' | 'audio', replyTo?: ChatMessage | null) => {
        const tempId = `uploading-${Date.now()}-${Math.random().toString(36).slice(2)}`;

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
          body: '',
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
              { mediaUrl: remoteUrl, mediaType, replyToId: replyTo?.id },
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

    const retryMedia = useCallback(
      (message: ChatMessage) => {
        if (!message.mediaUrl || !message.mediaType) return;
        qc.setQueryData<ChatThread>(key, (prev) =>
          prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== message.id) } : prev,
        );
        if (message.mediaType === 'file') {
          sendFile({ uri: message.mediaUrl, name: message.fileName ?? 'file', mime: '', size: message.fileSize ?? 0 });
        } else {
          sendMedia(message.mediaUrl, message.mediaType);
        }
      },
      [qc, key, sendMedia, sendFile],
    );

    return { sendMedia, sendFile, retryMedia };
  }

  return {
    conversationsKey,
    threadKey,
    useConversations,
    useThread,
    useSendMessage,
    useSendMediaMessage,
    useSetBlock,
  };
}
