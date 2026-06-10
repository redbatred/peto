import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { secureStorage } from '@/lib/secureStorage';
import i18n from './index';
import type { LanguageCode } from './languages';

interface LanguageState {
  /** The user's chosen language, or null to follow the detected device language. */
  language: LanguageCode | null;
  isHydrated: boolean;
  setLanguage: (code: LanguageCode) => void;
  setHydrated: () => void;
}

/**
 * Persists the user's language choice and keeps i18next in sync. On rehydration
 * the saved language is applied so the app opens in the chosen language.
 */
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: null,
      isHydrated: false,
      setLanguage: (code) => {
        i18n.changeLanguage(code);
        set({ language: code });
      },
      setHydrated: () => set({ isHydrated: true }),
    }),
    {
      name: 'peto-language',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({ language: state.language }),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.warn('[languageStore] rehydration error', error);
        }
        if (state?.language) {
          i18n.changeLanguage(state.language);
        }
        useLanguageStore.getState().setHydrated();
      },
    },
  ),
);
