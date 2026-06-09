import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api, ApiError } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';
import type { AuthResponse } from '@/types';

interface SignUpVars {
  fullName: string;
  email: string;
  password: string;
}

export function useSignUp() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setAuth = useAuthStore((s) => s.setAuth);

  const mutation = useMutation<AuthResponse, ApiError, SignUpVars>({
    mutationFn: (vars) => api.post<AuthResponse>('/auth/register', vars),
    onSuccess: ({ user, accessToken, refreshToken }) => {
      queryClient.clear();
      setAuth(user, accessToken, refreshToken);
      router.replace('/(tabs)' as any);
    },
  });

  return {
    signUp: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
