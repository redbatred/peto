import { api, bizApi } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';
import { useBusinessAuthStore } from '@/store/businessAuthStore';

/**
 * Persist the chosen language to whichever account is signed in, so the backend
 * keeps the stored locale fresh and can localize transactional emails (booking
 * confirmations, reminders, the welcome email, etc.) even after a mid-session
 * language change. Best-effort and silent: a failed sync must never disrupt the
 * UI. The Accept-Language header already localizes request-triggered emails; this
 * keeps the stored value (used by emails sent without a live request) in sync.
 */
export function syncAccountLocale(locale: string): void {
  try {
    if (useAuthStore.getState().accessToken) {
      void api.patch('/users/me', { locale }).catch(() => {});
    }
  } catch {
    /* ignore */
  }
  try {
    if (useBusinessAuthStore.getState().accessToken) {
      void bizApi.patch('/business/me/locale', { locale }).catch(() => {});
    }
  } catch {
    /* ignore */
  }
}
