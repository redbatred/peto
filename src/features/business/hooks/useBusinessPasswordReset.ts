import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';

interface ForgotResponse {
  ok: boolean;
  /** Present only in development so the flow is testable without email. */
  devCode?: string;
}

/** Step 1 - request a reset code for a business email. */
export function useRequestBusinessPasswordReset() {
  const mutation = useMutation<ForgotResponse, ApiError, string>({
    mutationFn: (email) => api.post<ForgotResponse>('/business/auth/forgot-password', { email }),
  });
  return {
    requestReset: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
    data: mutation.data,
  };
}

interface ResetVars {
  email: string;
  code: string;
  password: string;
}

/** Step 2 - submit the code + new password. */
export function useResetBusinessPassword() {
  const mutation = useMutation<{ ok: boolean }, ApiError, ResetVars>({
    mutationFn: (vars) => api.post<{ ok: boolean }>('/business/auth/reset-password', vars),
  });
  return {
    resetPassword: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
