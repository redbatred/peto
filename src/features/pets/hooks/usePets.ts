import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Pet } from '@/types';

export function usePets() {
  const { data, isLoading, isError, refetch } = useQuery<Pet[]>({
    queryKey: ['pets'],
    queryFn: () => api.get<Pet[]>('/pets'),
  });

  return { pets: data ?? [], isLoading, isError, refetch };
}
