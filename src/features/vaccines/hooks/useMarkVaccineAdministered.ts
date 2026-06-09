import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Vaccine } from '@/types';

export function useMarkVaccineAdministered() {
  const queryClient = useQueryClient();

  const mutation = useMutation<Vaccine, ApiError, string>({
    mutationFn: (id) =>
      api.patch<Vaccine>(`/vaccines/${id}`, {
        status:         'completed',
        administeredAt: new Date().toISOString(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vaccines'] });
    },
  });

  return {
    markAdministered: mutation.mutate,
    isPending:        mutation.isPending,
    pendingId:        mutation.variables ?? null,
  };
}
