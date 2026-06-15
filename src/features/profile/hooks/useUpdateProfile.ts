import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import { useAuthStore } from '@/store/authStore';
import type { User } from '@/types';

interface UpdateProfileVars {
  fullName?: string;
  email?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  locale?: 'en' | 'sq';
  notifyMessages?: boolean;
  notifyBookings?: boolean;
}

export function useUpdateProfile() {
  const setUser = useAuthStore((s) => s.setUser);

  const mutation = useMutation<User, ApiError, UpdateProfileVars>({
    mutationFn: (vars) => api.patch<User>('/users/me', vars),
    onSuccess: (updatedUser) => setUser(updatedUser),
  });

  return {
    updateProfile: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
