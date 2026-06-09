/**
 * Ephemeral real-time UI state (not persisted, not in React Query): who is
 * typing in which conversation, and which identities are currently online.
 * Fed by RealtimeProvider's socket handlers; read by chat screens.
 */
import { create } from 'zustand';

export const presenceKey = (kind: 'user' | 'clinic', id: string): string => `${kind}:${id}`;

interface RealtimeState {
  /** conversationId -> the other party is typing right now */
  typing: Record<string, boolean>;
  /** `${kind}:${id}` -> online */
  presence: Record<string, boolean>;
  setTyping: (conversationId: string, typing: boolean) => void;
  setPresence: (kind: 'user' | 'clinic', id: string, online: boolean) => void;
}

export const useRealtimeStore = create<RealtimeState>((set) => ({
  typing: {},
  presence: {},
  setTyping: (conversationId, typing) =>
    set((s) =>
      s.typing[conversationId] === typing
        ? s
        : { typing: { ...s.typing, [conversationId]: typing } },
    ),
  setPresence: (kind, id, online) =>
    set((s) => {
      const key = presenceKey(kind, id);
      return s.presence[key] === online ? s : { presence: { ...s.presence, [key]: online } };
    }),
}));
