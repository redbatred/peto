import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Vaccine } from '@/types';

export interface CreateVaccineVars {
  petId:           string;
  name:            string;
  status:          string;
  administeredAt?: string;
  dueAt?:          string;
  clinicId?:       string;
  batchNumber?:    string;
}

export function useCreateVaccine() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Vaccine, ApiError, CreateVaccineVars>({
    mutationFn: (vars) => api.post<Vaccine>('/vaccines', vars),
    onSuccess: (_vaccine, vars) => {
      queryClient.invalidateQueries({ queryKey: ['vaccines'] });
      queryClient.invalidateQueries({ queryKey: ['vaccines', vars.petId] });
    },
  });
  return {
    createVaccine: mutation.mutate,
    isPending:     mutation.isPending,
    error:         mutation.error?.message ?? null,
  };
}
