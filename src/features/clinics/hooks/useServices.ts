import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Service } from '@/types';

export function useServices(clinicId?: string) {
  const url = clinicId ? `/services?clinicId=${clinicId}` : '/services';
  const { data, isLoading } = useQuery<Service[]>({
    queryKey: clinicId ? ['services', clinicId] : ['services'],
    queryFn:  () => api.get<Service[]>(url),
    staleTime: 5 * 60_000,
  });
  return { services: data ?? [], isLoading };
}
