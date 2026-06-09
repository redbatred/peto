import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { PetDocument } from '@/types';

export function useDocuments(petId?: string) {
  const url = petId ? `/documents?petId=${petId}` : '/documents';
  const { data, isLoading, isError, refetch } = useQuery<PetDocument[]>({
    queryKey: petId ? ['documents', petId] : ['documents'],
    queryFn:  () => api.get<PetDocument[]>(url),
  });
  return { documents: data ?? [], isLoading, isError, refetch };
}
