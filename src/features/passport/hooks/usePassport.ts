import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { PetPassport } from '@/types';

export function usePassport(petId: string) {
  const { data, isLoading, isError, refetch } = useQuery<PetPassport | null>({
    queryKey: ['passport', petId],
    enabled:  !!petId,
    queryFn:  async () => {
      try {
        return await api.get<PetPassport>(`/passports/${petId}`);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
  });
  return { passport: data ?? null, isLoading, isError, refetch };
}
