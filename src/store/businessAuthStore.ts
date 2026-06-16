import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { secureStorage } from '@/lib/secureStorage';
import type { BusinessUser, Clinic, BusinessAuthResponse } from '@/types';

interface BusinessAuthState {
  businessUser:  BusinessUser | null;
  clinic:        Clinic | null;
  accessToken:   string | null;
  refreshToken:  string | null;
  isHydrated:    boolean;

  setAuth:        (data: BusinessAuthResponse) => void;
  updateClinic:   (clinic: Clinic) => void;
  setBusinessUser:(user: BusinessUser) => void;
  setTokens:      (accessToken: string, refreshToken: string) => void;
  clearAuth:      () => void;
  setHydrated:    () => void;
}

export const useBusinessAuthStore = create<BusinessAuthState>()(
  persist(
    (set) => ({
      businessUser:  null,
      clinic:        null,
      accessToken:   null,
      refreshToken:  null,
      isHydrated:    false,

      setAuth: (data) =>
        set({
          businessUser: data.businessUser,
          clinic:       data.clinic,
          accessToken:  data.accessToken,
          refreshToken: data.refreshToken,
        }),

      updateClinic: (clinic) => set({ clinic }),

      setBusinessUser: (businessUser) => set({ businessUser }),

      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),

      clearAuth: () =>
        set({ businessUser: null, clinic: null, accessToken: null, refreshToken: null }),

      setHydrated: () => set({ isHydrated: true }),
    }),
    {
      name:    'peto-biz-auth-v3',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({
        businessUser: state.businessUser,
        clinic:       state.clinic,
        accessToken:  state.accessToken,
        refreshToken: state.refreshToken,
      }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.warn('[businessAuthStore] rehydration error', error);
        useBusinessAuthStore.getState().setHydrated();
      },
    },
  ),
);
