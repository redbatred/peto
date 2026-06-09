import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import type { Clinic } from '@/types';

export function useUpdateBusinessProfile() {
  const qc = useQueryClient();
  const { updateClinic } = useBusinessAuthStore();

  const { mutate, isPending, error } = useMutation({
    mutationFn: (body: Partial<Clinic>) =>
      bizApi.patch<Clinic>('/business/profile', body),
    onSuccess: (updated) => {
      updateClinic(updated);
      qc.invalidateQueries({ queryKey: ['business-profile'] });
    },
  });

  return {
    updateProfile: mutate,
    isPending,
    error: error ? (error as Error).message : null,
  };
}
