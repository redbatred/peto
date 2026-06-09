import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { MedicalRecord } from '@/types';

export function useMedicalRecords(petId?: string) {
  const url = petId ? `/medical-records?petId=${petId}` : '/medical-records';
  const { data, isLoading, isError, refetch } = useQuery<MedicalRecord[]>({
    queryKey: petId ? ['records', petId] : ['records'],
    queryFn:  () => api.get<MedicalRecord[]>(url),
  });
  return { records: data ?? [], isLoading, isError, refetch };
}
