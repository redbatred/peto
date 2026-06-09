import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Pet } from '@/types';

export interface CreatePetVars {
  name: string;
  species: string;
  gender: string;
  breed?: string;
  birthDate?: string;
  weightKg?: number;
  colorHex?: string;
  photoUrl?: string;
  microchipId?: string;
  notes?: string;
}

export function useCreatePet() {
  const queryClient = useQueryClient();

  const mutation = useMutation<Pet, ApiError, CreatePetVars>({
    mutationFn: (vars) => api.post<Pet>('/pets', vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pets'] });
    },
  });

  return {
    createPet: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
