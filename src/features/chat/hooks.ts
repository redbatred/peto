/**
 * Concrete chat hooks for both sides, built from the shared factory.
 *   - Consumer hooks talk to `/chat/*` via the user `api` client.
 *   - Business hooks talk to `/business/chat/*` via the `bizApi` client.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, bizApi } from '@/lib/apiClient';
import { uploadChatMedia, uploadBusinessChatMedia, uploadChatFile, uploadBusinessChatFile } from '@/lib/uploadChatMedia';
import type {
  BusinessConversation,
  ReportReason,
  ReportTargetType,
  UserConversation,
} from '@/types';
import { createChatHooks } from './createChatHooks';

interface ReportVars {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  note?: string;
}

// ── Consumer ────────────────────────────────────────────────────────────────
const userChat = createChatHooks<UserConversation>({
  client: api,
  basePath: '/chat',
  keyPrefix: 'chat',
  meSide: 'user',
  uploadMedia: uploadChatMedia,
  uploadFile: uploadChatFile,
});

export const useConversations = userChat.useConversations;
export const useChatThread = userChat.useThread;
export const useSendMessage = userChat.useSendMessage;
export const useSendMediaMessage = userChat.useSendMediaMessage;
export const useSetBlock = userChat.useSetBlock;
export const useLoadOlder = userChat.useLoadOlder;
export const useMessageActions = userChat.useMessageActions;
export const useSearchMessages = userChat.useSearchMessages;
export const useStarredMessages = userChat.useStarredMessages;
export const useConversationActions = userChat.useConversationActions;

/** Submit a moderation report as a pet owner. */
export function useReport() {
  return useMutation<{ id: string }, Error, ReportVars>({
    mutationFn: (vars) => api.post<{ id: string }>('/reports', vars),
  });
}

/** Open (or create) the thread with a clinic, then resolve its id. */
export function useStartConversation() {
  const qc = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: (clinicId) => api.post<{ id: string }>('/chat/conversations', { clinicId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: userChat.conversationsKey }),
  });
}

// ── Business ────────────────────────────────────────────────────────────────
const businessChat = createChatHooks<BusinessConversation>({
  client: bizApi,
  basePath: '/business/chat',
  keyPrefix: 'biz-chat',
  meSide: 'business',
  uploadMedia: uploadBusinessChatMedia,
  uploadFile: uploadBusinessChatFile,
});

export const useBusinessConversations = businessChat.useConversations;
export const useBusinessChatThread = businessChat.useThread;
export const useSendBusinessMessage = businessChat.useSendMessage;
export const useSendBusinessMediaMessage = businessChat.useSendMediaMessage;
export const useSetBusinessBlock = businessChat.useSetBlock;
export const useBusinessLoadOlder = businessChat.useLoadOlder;
export const useBusinessMessageActions = businessChat.useMessageActions;
export const useBusinessSearchMessages = businessChat.useSearchMessages;
export const useBusinessStarredMessages = businessChat.useStarredMessages;
export const useBusinessConversationActions = businessChat.useConversationActions;

/** Submit a moderation report as a business. */
export function useBusinessReport() {
  return useMutation<{ id: string }, Error, ReportVars>({
    mutationFn: (vars) => bizApi.post<{ id: string }>('/business/reports', vars),
  });
}

/** Open (or create) the thread with a customer, then resolve its id. */
export function useStartBusinessConversation() {
  const qc = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: (userId) => bizApi.post<{ id: string }>('/business/chat/conversations', { userId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: businessChat.conversationsKey }),
  });
}
