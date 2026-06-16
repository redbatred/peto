import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';

/** Request (send) a verification code, and confirm it. On confirm, flips the
 *  store user to emailVerified so banners/rows update immediately. */
export function useEmailVerification() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const request = useMutation<{ devCode?: string }, ApiError, void>({
    mutationFn: () => api.post<{ devCode?: string }>('/auth/verify-email/request'),
  });

  const confirm = useMutation<void, ApiError, string>({
    mutationFn: (code) => api.post<void>('/auth/verify-email/confirm', { code }),
    onSuccess: () => { if (user) setUser({ ...user, emailVerified: true }); },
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
