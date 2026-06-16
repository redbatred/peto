import { useMutation } from '@tanstack/react-query';
import { bizApi, ApiError } from '@/lib/apiClient';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import type { BusinessUser } from '@/types';

interface ReissuedTokens { accessToken: string; refreshToken: string; }

/** Change the business password; stores the re-issued tokens for this device. */
export function useBusinessChangePassword() {
  const setTokens = useBusinessAuthStore((s) => s.setTokens);
  const mutation = useMutation<ReissuedTokens, ApiError, { currentPassword: string; newPassword: string }>({
    mutationFn: (vars) => bizApi.patch<ReissuedTokens>('/business/me/password', vars),
    onSuccess: (tokens) => setTokens(tokens.accessToken, tokens.refreshToken),
  });
  return { changePassword: mutation.mutate, isPending: mutation.isPending, error: mutation.error?.message ?? null };
}

/** Update business per-category notification preferences. */
export function useBusinessNotificationPrefs() {
  const setBusinessUser = useBusinessAuthStore((s) => s.setBusinessUser);
  const mutation = useMutation<BusinessUser, ApiError, { notifyMessages?: boolean; notifyBookings?: boolean }>({
    mutationFn: (vars) => bizApi.patch<BusinessUser>('/business/me/notifications', vars),
    onSuccess: (user) => setBusinessUser(user),
  });
  return { setPrefs: mutation.mutate, isPending: mutation.isPending };
}

/** Business email verification: request a code + confirm it. */
export function useBusinessEmailVerification() {
  const businessUser = useBusinessAuthStore((s) => s.businessUser);
  const setBusinessUser = useBusinessAuthStore((s) => s.setBusinessUser);

  const request = useMutation<{ devCode?: string }, ApiError, void>({
    mutationFn: () => bizApi.post<{ devCode?: string }>('/business/auth/verify-email/request'),
  });
  const confirm = useMutation<void, ApiError, string>({
    mutationFn: (code) => bizApi.post<void>('/business/auth/verify-email/confirm', { code }),
    onSuccess: () => { if (businessUser) setBusinessUser({ ...businessUser, emailVerified: true }); },
  });

  return {
    requestCode: request.mutateAsync,
    requesting: request.isPending,
    confirmCode: confirm.mutate,
    confirming: confirm.isPending,
    confirmError: confirm.error?.message ?? null,
    confirmed: confirm.isSuccess,
  };
}
