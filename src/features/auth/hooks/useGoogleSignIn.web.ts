import { useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { api, ApiError } from '@/lib/apiClient';
import { GOOGLE_OAUTH, isGoogleConfigured } from '@/lib/config';
import { useAuthStore } from '@/store/authStore';
import type { AuthResponse } from '@/types';

// Required for the web popup / redirect to resolve the auth session.
WebBrowser.maybeCompleteAuthSession();

/**
 * Google Sign-In flow.
 *
 * Runs the OAuth ID-token flow on the client (web popup / native browser), then
 * sends the resulting Google ID token to our backend, which verifies it with
 * Google and returns our own session tokens. The client never trusts Google
 * claims directly - only the verified session the server issues.
 */
export function useGoogleSignIn() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId:     GOOGLE_OAUTH.webClientId,
    iosClientId:     GOOGLE_OAUTH.iosClientId,
    androidClientId: GOOGLE_OAUTH.androidClientId,
    // Generic fallback so the platform invariant passes even if only some
    // platform-specific IDs are provided.
    clientId:
      GOOGLE_OAUTH.webClientId ?? GOOGLE_OAUTH.iosClientId ?? GOOGLE_OAUTH.androidClientId,
  });

  useEffect(() => {
    if (!response) return;

    if (response.type === 'success') {
      const idToken = response.params?.id_token ?? response.authentication?.idToken;
      if (idToken) {
        exchangeToken(idToken);
      } else {
        setError(t('misc.googleNoIdToken'));
        setIsPending(false);
      }
    } else if (response.type === 'error') {
      setError(response.error?.message ?? t('misc.googleSignInFailed'));
      setIsPending(false);
    } else {
      // 'cancel' | 'dismiss' | 'locked'
      setIsPending(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  async function exchangeToken(idToken: string) {
    try {
      setIsPending(true);
      const data = await api.post<AuthResponse>('/auth/google', { idToken });
      queryClient.clear();
      setAuth(data.user, data.accessToken, data.refreshToken);
      router.replace('/(tabs)' as never);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('misc.googleCouldNotSignIn'));
    } finally {
      setIsPending(false);
    }
  }

  const signIn = () => {
    setError(null);
    if (!isGoogleConfigured || !request) {
      setError(t('misc.googleNotConfigured'));
      return;
    }
    setIsPending(true);
    promptAsync().catch(() => {
      setError(t('misc.googleCouldNotOpen'));
      setIsPending(false);
    });
  };

  return {
    signInWithGoogle: signIn,
    isPending,
    error,
    /** Whether the button can actually start the flow. */
    available: isGoogleConfigured,
  };
}
