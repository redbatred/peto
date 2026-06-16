import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';

interface ChangePasswordVars {
  currentPassword: string;
  newPassword: string;
}

interface ReissuedTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Changes the signed-in user's password (the server verifies the current one).
 * The server bumps tokenVersion to revoke other sessions and returns fresh tokens
 * for THIS device, which we store so the current session keeps working.
 */
export function useChangePassword() {
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);

  const mutation = useMutation<ReissuedTokens, ApiError, ChangePasswordVars>({
    mutationFn: (vars) => api.patch<ReissuedTokens>('/users/me/password', vars),
    onSuccess: (tokens) => {
      if (user) setAuth(user, tokens.accessToken, tokens.refreshToken);
    },
  });

  return {
    changePassword: mutation.mutate,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    error: mutation.error?.message ?? null,
  };
}
