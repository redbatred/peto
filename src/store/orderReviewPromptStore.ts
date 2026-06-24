/**
 * Remembers which fulfilled orders we've already nudged the customer to review,
 * so the post-order rating sheet shows once per order. Persisted (tiny id map).
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { secureStorage } from '@/lib/secureStorage';

interface OrderReviewPromptState {
  prompted: Record<string, true>;
  markPrompted: (orderId: string) => void;
}

export const useOrderReviewPromptStore = create<OrderReviewPromptState>()(
  persist(
    (set, get) => ({
      prompted: {},
      markPrompted: (orderId) => set({ prompted: { ...get().prompted, [orderId]: true } }),
    }),
    {
      name: 'peto-order-review-prompts',
      storage: createJSONStorage(() => secureStorage),
    },
  ),
);
