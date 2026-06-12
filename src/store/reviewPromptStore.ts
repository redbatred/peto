/**
 * Tracks which completed appointments we've already nudged the customer to review.
 * We persist a single high-water timestamp (the completion time of the most
 * recent appointment we've shown a prompt for) rather than a growing id list, so
 * it stays tiny in SecureStore and never re-prompts older visits.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { secureStorage } from '@/lib/secureStorage';

interface ReviewPromptState {
  /** Completion time (ms) of the newest visit we've already prompted for. */
  lastSeenAt: number;
  setLastSeen: (ms: number) => void;
}

export const useReviewPromptStore = create<ReviewPromptState>()(
  persist(
    (set, get) => ({
      lastSeenAt: 0,
      setLastSeen: (ms) => {
        if (ms > get().lastSeenAt) set({ lastSeenAt: ms });
      },
    }),
    {
      name: 'peto-review-prompts',
      storage: createJSONStorage(() => secureStorage),
    },
  ),
);
