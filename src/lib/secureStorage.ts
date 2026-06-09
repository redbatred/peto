/**
 * Cross-platform key/value storage.
 *
 * Uses `expo-secure-store` (encrypted Keychain/Keystore) on native, where it is
 * supported. On web, expo-secure-store is unavailable - calling it throws
 * `ExpoSecureStore.default.setValueWithKeyAsync is not a function` - so we fall
 * back to `localStorage`. All methods are best-effort and never throw, so a
 * storage failure can't crash the UI.
 *
 * Note: SecureStore keys must match `[A-Za-z0-9._-]+`; the keys used in this app
 * (e.g. `peto_onboarding_seen`, `peto-auth`) already satisfy that.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const isWeb = Platform.OS === 'web';

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      if (isWeb) {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      }
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      if (isWeb) {
        if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
        return;
      }
      await SecureStore.setItemAsync(key, value);
    } catch (e) {
      console.warn('[secureStorage] setItem failed', e);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      if (isWeb) {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch {
      /* ignore */
    }
  },
};
