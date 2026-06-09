import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { Service } from '@/types';

export function useBusinessServices() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery<Service[]>({
    queryKey: ['business-services'],
    queryFn:  () => bizApi.get<Service[]>('/business/services'),
    staleTime: 60_000,
  });

  const createService = useMutation({
    mutationFn: (body: Omit<Service, 'id' | 'clinicId'>) =>
      bizApi.post<Service>('/business/services', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-services'] }),
  });

  const updateService = useMutation({
    mutationFn: ({ id, ...body }: Partial<Service> & { id: string }) =>
      bizApi.patch<Service>(`/business/services/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-services'] }),
  });

  const deleteService = useMutation({
    mutationFn: (id: string) => bizApi.delete<void>(`/business/services/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-services'] }),
  });

  return {
    services: data ?? [],
    isLoading,
    isError,
    refetch,
    createService: createService.mutate,
    isCreating: createService.isPending,
    updateService: updateService.mutate,
    isUpdating: updateService.isPending,
    deleteService: deleteService.mutate,
    isDeleting: deleteService.isPending,
  };
}
