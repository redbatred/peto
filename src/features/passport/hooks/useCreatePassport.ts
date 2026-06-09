import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { PetPassport } from '@/types';

export interface CreatePassportVars {
  petId:    string;
  issuedBy: string;
  country:  string;
}

export function useCreatePassport() {
  const queryClient = useQueryClient();
  const mutation = useMutation<PetPassport, ApiError, CreatePassportVars>({
    mutationFn: (vars) => api.post<PetPassport>('/passports', vars),
    onSuccess: (_passport, vars) => {
      queryClient.invalidateQueries({ queryKey: ['passports'] });
      queryClient.invalidateQueries({ queryKey: ['passport', vars.petId] });
    },
  });
  return {
    createPassport: mutation.mutate,
    isPending:      mutation.isPending,
    error:          mutation.error?.message ?? null,
  };
}
