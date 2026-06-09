import { useEffect } from 'react';
import { api } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';
import type { User } from '@/types';

/**
 * Refreshes the signed-in user's full profile from the server once the
 * persisted auth state has hydrated.
 *
 * The login/register responses are enough to authenticate, but a token
 * persisted from an older session (or a session created before fields like
 * phone/avatarUrl/locale existed) can leave the cached `user` partial. Fetching
 * `GET /users/me` on boot guarantees the store always holds the canonical user.
 *
 * Silent by design: a failure here (offline, expired session) should not block
 * the UI - protected requests will surface auth errors on their own.
 */
export function useHydrateUser(): void {
  const isHydrated   = useAuthStore((s) => s.isHydrated);
  const accessToken  = useAuthStore((s) => s.accessToken);
  const setUser      = useAuthStore((s) => s.setUser);

  useEffect(() => {
    if (!isHydrated || !accessToken) return;
    let cancelled = false;

    api
      .get<User>('/users/me')
      .then((user) => {
        if (!cancelled) setUser(user);
      })
      .catch(() => {
        // Ignore - apiClient already clears auth on an unrecoverable 401.
      });

    return () => {
      cancelled = true;
    };
  }, [isHydrated, accessToken, setUser]);
}
