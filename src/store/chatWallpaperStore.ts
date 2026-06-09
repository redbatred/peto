/**
 * Persisted chat wallpaper preference (global, all conversations).
 * A custom photo (`customUri`) always wins; otherwise `presetId` selects a
 * built-in doodle theme ('default' = theme-aware).
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { secureStorage } from '@/lib/secureStorage';

interface ChatWallpaperState {
  presetId: string;
  customUri: string | null;
  setPreset: (id: string) => void;
  setCustom: (uri: string) => void;
}

export const useChatWallpaper = create<ChatWallpaperState>()(
  persist(
    (set) => ({
      presetId: 'default',
      customUri: null,
      setPreset: (id) => set({ presetId: id, customUri: null }),
      setCustom: (uri) => set({ customUri: uri }),
    }),
    {
      name: 'peto-chat-wallpaper',
      storage: createJSONStorage(() => secureStorage),
    },
  ),
);
