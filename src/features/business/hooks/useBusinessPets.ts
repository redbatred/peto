import { useQuery } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { BusinessPet } from '@/types';

export function useBusinessPets() {
  const { data, isLoading, isError, refetch } = useQuery<BusinessPet[]>({
    queryKey: ['business-pets'],
    queryFn:  () => bizApi.get<BusinessPet[]>('/business/pets'),
    staleTime: 60_000,
  });
  return { pets: data ?? [], isLoading, isError, refetch };
}
