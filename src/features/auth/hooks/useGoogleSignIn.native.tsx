import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  GoogleSignin,
  isSuccessResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { api, ApiError } from '@/lib/apiClient';
import { GOOGLE_OAUTH, isGoogleConfigured } from '@/lib/config';
import { useAuthStore } from '@/store/authStore';
import type { AuthResponse } from '@/types';

/**
 * Native Google Sign-In (iOS + Android) via the native SDK.
 *
 * Uses Google's native account picker - no in-app browser, no OAuth redirect,
 * no custom URI scheme, no deep link. The native flow returns an ID token
 * directly, which we hand to our backend for verification (the client never
 * trusts Google claims; only the verified session the server issues).
 *
 * `webClientId` is required for the SDK to mint an ID token whose `aud` matches
 * the server's configured client ID. On Android the matching OAuth client
 * (package `com.peto.app` + the signing keystore SHA-1) must exist in the same
 * Google Cloud project, or sign-in fails with DEVELOPER_ERROR.
 *
 * The web build resolves the sibling `useGoogleSignIn.ts` (expo-auth-session)
 * instead - this file is only bundled for native platforms.
 */
let configured = false;
function ensureConfigured() {
  if (configured) return;
  GoogleSignin.configure({
    webClientId: GOOGLE_OAUTH.webClientId,
    iosClientId: GOOGLE_OAUTH.iosClientId,
    // We only need identity; no server-side offline access / refresh token.
    offlineAccess: false,
  });
  configured = true;
}

export function useGoogleSignIn() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function exchangeToken(idToken: string) {
    const data = await api.post<AuthResponse>('/auth/google', { idToken });
    queryClient.clear();
    setAuth(data.user, data.accessToken, data.refreshToken);
    router.replace('/(tabs)' as never);
  }

  const signIn = async () => {
    setError(null);
    if (!isGoogleConfigured) {
      setError(t('misc.googleNotConfigured'));
      return;
    }
    setIsPending(true);
    try {
      ensureConfigured();
      // Android needs Play Services; no-op on iOS.
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

      // Sign out any cached account so the native account picker is always shown.
      await GoogleSignin.signOut().catch(() => {});

      const response = await GoogleSignin.signIn();
      if (!isSuccessResponse(response)) {
        // User dismissed the native picker.
        setIsPending(false);
        return;
      }

      const idToken = response.data.idToken;
      if (!idToken) {
        setError(t('misc.googleNoIdToken'));
        setIsPending(false);
        return;
      }
      await exchangeToken(idToken);
    } catch (e) {
      if (isErrorWithCode(e)) {
        switch (e.code) {
          case statusCodes.SIGN_IN_CANCELLED:
            break; // silent: user backed out
          case statusCodes.IN_PROGRESS:
            break; // a prompt is already showing
          case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            setError(t('misc.googleSignInFailed'));
            break;
          default:
            setError(t('misc.googleCouldNotSignIn'));
        }
      } else if (e instanceof ApiError) {
        setError(e.message);
      } else {
        setError(t('misc.googleCouldNotSignIn'));
      }
    } finally {
      setIsPending(false);
    }
  };

  return {
    signInWithGoogle: signIn,
    isPending,
    error,
    /** Whether the button can actually start the flow. */
    available: isGoogleConfigured,
  };
}
