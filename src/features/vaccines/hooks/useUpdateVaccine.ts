import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Vaccine } from '@/types';

export interface UpdateVaccineVars {
  id:              string;
  name?:           string;
  status?:         string;
  administeredAt?: string;
  dueAt?:          string;
  clinicId?:       string;
  batchNumber?:    string;
}

export function useUpdateVaccine() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Vaccine, ApiError, UpdateVaccineVars>({
    mutationFn: ({ id, ...data }) => api.patch<Vaccine>(`/vaccines/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vaccines'] });
    },
  });
  return {
    updateVaccine: mutation.mutate,
    isPending:     mutation.isPending,
    error:         mutation.error?.message ?? null,
  };
}
