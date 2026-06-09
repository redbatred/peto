import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Clinic } from '@/types';

export function useClinic(clinicId: string) {
  const { data, isLoading, isError, refetch } = useQuery<Clinic>({
    queryKey: ['clinic', clinicId],
    enabled: !!clinicId,
    queryFn: () => api.get<Clinic>(`/clinics/${clinicId}`),
    staleTime: 2 * 60_000,
  });
  return { clinic: data ?? null, isLoading, isError, refetch };
}
