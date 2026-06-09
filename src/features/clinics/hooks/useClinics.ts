import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Clinic } from '@/types';

export function useClinics() {
  const { data, isLoading } = useQuery<Clinic[]>({
    queryKey: ['clinics'],
    queryFn:  () => api.get<Clinic[]>('/clinics'),
    staleTime: 5 * 60_000, // clinics rarely change - cache 5 min
  });
  return { clinics: data ?? [], isLoading };
}
