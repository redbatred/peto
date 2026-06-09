import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api, ApiError } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';

/**
 * Permanently deletes the signed-in user's account, then clears all local state.
 * Required by Apple (5.1.1(v)) and Google Play for apps with account creation.
 */
export function useDeleteAccount() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const mutation = useMutation<void, ApiError, void>({
    mutationFn: () => api.delete<void>('/users/me'),
    onSuccess: () => {
      clearAuth();
      queryClient.clear();
      router.replace('/sign-in');
    },
  });

  return {
    deleteAccount: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
