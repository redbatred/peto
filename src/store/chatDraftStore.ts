import { create } from 'zustand';

/**
 * Per-conversation unsent message drafts (WhatsApp-style): the text you typed but
 * didn't send is restored when you reopen the chat, and shown as "Draft: …" in
 * the conversation list. Shared by consumer + business chats (keyed by
 * conversationId, which is unique across both). In-memory: survives navigating
 * away and back within a session.
 */
interface ChatDraftState {
  drafts: Record<string, string>;
  setDraft: (conversationId: string, text: string) => void;
  clearDraft: (conversationId: string) => void;
}

export const useChatDraftStore = create<ChatDraftState>((set) => ({
  drafts: {},
  setDraft: (conversationId, text) =>
    set((s) => {
      const trimmed = text.trim();
      if (!trimmed) {
        if (!s.drafts[conversationId]) return s;
        const next = { ...s.drafts };
        delete next[conversationId];
        return { drafts: next };
      }
      return { drafts: { ...s.drafts, [conversationId]: text } };
    }),
  clearDraft: (conversationId) =>
    set((s) => {
      if (!s.drafts[conversationId]) return s;
      const next = { ...s.drafts };
      delete next[conversationId];
      return { drafts: next };
    }),
}));

/** Read a single conversation's draft (reactive). */
export const useDraft = (conversationId: string): string =>
  useChatDraftStore((s) => s.drafts[conversationId] ?? '');
