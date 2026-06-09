import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { PetPassport } from '@/types';

export function usePassports() {
  const { data, isLoading } = useQuery<PetPassport[]>({
    queryKey:  ['passports'],
    queryFn:   () => api.get<PetPassport[]>('/passports'),
    staleTime: 2 * 60_000,
  });
  return { passports: data ?? [], isLoading };
}
