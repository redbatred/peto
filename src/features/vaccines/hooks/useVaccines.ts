import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Vaccine } from '@/types';

export function useVaccines(petId?: string) {
  const url = petId ? `/vaccines?petId=${petId}` : '/vaccines';
  const { data, isLoading, isError, refetch } = useQuery<Vaccine[]>({
    queryKey: petId ? ['vaccines', petId] : ['vaccines'],
    queryFn:  () => api.get<Vaccine[]>(url),
  });
  return { vaccines: data ?? [], isLoading, isError, refetch };
}
