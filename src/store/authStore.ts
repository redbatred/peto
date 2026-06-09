/**
 * Global auth state store.
 * Persists accessToken + refreshToken + user to expo-secure-store.
 * Used by apiClient (via .getState()) and all protected screens.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { secureStorage } from '@/lib/secureStorage';
import type { User } from '@/types';

// ---------- State shape ----------

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  /** Browsing without an account (Apple 5.1.1 "use the app without sign-up"). */
  isGuest: boolean;
  /** True once the persisted state has been loaded from SecureStore */
  isHydrated: boolean;

  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  setUser: (user: User) => void;
  /** Enter the app as a guest (no account). */
  continueAsGuest: () => void;
  clearAuth: () => void;
  setHydrated: () => void;
}

// ---------- Store ----------

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isGuest: false,
      isHydrated: false,

      // A real sign-in always exits guest mode.
      setAuth: (user, accessToken, refreshToken) =>
        set({ user, accessToken, refreshToken, isGuest: false }),

      setUser: (user) => set({ user }),

      continueAsGuest: () =>
        set({ user: null, accessToken: null, refreshToken: null, isGuest: true }),

      // Clears the session but NOT guest mode, so a failed token refresh can
      // never silently kick a guest out of the app.
      clearAuth: () =>
        set({ user: null, accessToken: null, refreshToken: null }),

      setHydrated: () => set({ isHydrated: true }),
    }),
    {
      name: 'peto-auth',
      storage: createJSONStorage(() => secureStorage),
      // Only persist the auth tokens + user. `isGuest` is intentionally NOT
      // persisted: guest mode is a per-session choice, so closing and reopening
      // the app returns a signed-out user to the sign-in screen rather than
      // silently dropping them back into guest browsing.
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          console.warn('[authStore] rehydration error', error);
        }
        // useAuthStore is assigned by the time this async callback fires
        useAuthStore.getState().setHydrated();
      },
    },
  ),
);
