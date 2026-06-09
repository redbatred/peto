import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api, ApiError } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import type { AuthResponse, BusinessAuthResponse } from '@/types';

interface SignInVars {
  email: string;
  password: string;
}

/**
 * Unified sign-in response. The backend tries a pet-owner login first, then a
 * business login, and tags the winner with a `type` so we know which store to
 * fill and where to send them.
 */
type SignInResponse =
  | ({ type: 'user' } & AuthResponse)
  | ({ type: 'business' } & BusinessAuthResponse);

/**
 * One sign-in for both pet owners and businesses. The screen does not need to
 * know which kind of account it is: we post to `/auth/signin` and route based
 * on the `type` the server returns.
 */
export function useSignIn() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setAuth = useAuthStore((s) => s.setAuth);
  const setBusinessAuth = useBusinessAuthStore((s) => s.setAuth);

  const mutation = useMutation<SignInResponse, ApiError, SignInVars>({
    mutationFn: (vars) => api.post<SignInResponse>('/auth/signin', vars),
    onSuccess: (data) => {
      // Drop any cached data from a previous session before the new one loads.
      queryClient.clear();

      if (data.type === 'business') {
        // Clear the other side so the root redirect can't route us back to it.
        useAuthStore.getState().clearAuth();
        setBusinessAuth(data);
        router.replace('/(business)' as any);
      } else {
        useBusinessAuthStore.getState().clearAuth();
        setAuth(data.user, data.accessToken, data.refreshToken);
        router.replace('/(tabs)' as any);
      }
    },
  });

  return {
    signIn: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
