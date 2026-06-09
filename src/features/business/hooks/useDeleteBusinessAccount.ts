import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { bizApi, ApiError } from '@/lib/apiClient';
import { useBusinessAuthStore } from '@/store/businessAuthStore';

/**
 * Permanently deletes the clinic/business account, then clears local state.
 * Required by Apple (5.1.1(v)) and Google Play for apps with account creation.
 */
export function useDeleteBusinessAccount() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearAuth = useBusinessAuthStore((s) => s.clearAuth);

  const mutation = useMutation<void, ApiError, void>({
    mutationFn: () => bizApi.delete<void>('/business/account'),
    onSuccess: () => {
      clearAuth();
      queryClient.clear();
      router.replace('/sign-in' as never);
    },
  });

  return {
    deleteAccount: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
