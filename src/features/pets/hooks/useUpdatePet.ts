import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Pet } from '@/types';

export interface UpdatePetVars {
  id: string;
  name?: string;
  species?: string;
  gender?: string;
  breed?: string;
  birthDate?: string;
  weightKg?: number;
  colorHex?: string;
  photoUrl?: string;
  microchipId?: string;
  notes?: string;
}

export function useUpdatePet() {
  const queryClient = useQueryClient();

  const mutation = useMutation<Pet, ApiError, UpdatePetVars>({
    mutationFn: ({ id, ...data }) => api.patch<Pet>(`/pets/${id}`, data),
    onSuccess: (_pet, vars) => {
      queryClient.invalidateQueries({ queryKey: ['pets'] });
      queryClient.invalidateQueries({ queryKey: ['pet', vars.id] });
    },
  });

  return {
    updatePet: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
