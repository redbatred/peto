import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';

interface ChangePasswordVars {
  currentPassword: string;
  newPassword: string;
}

/** Changes the signed-in user's password (the server verifies the current one). */
export function useChangePassword() {
  const mutation = useMutation<void, ApiError, ChangePasswordVars>({
    mutationFn: (vars) => api.patch<void>('/users/me/password', vars),
  });

  return {
    changePassword: mutation.mutate,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    error: mutation.error?.message ?? null,
  };
}
