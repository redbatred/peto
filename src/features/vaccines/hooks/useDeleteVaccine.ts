import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';

export function useDeleteVaccine() {
  const queryClient = useQueryClient();
  const mutation = useMutation<void, ApiError, string>({
    mutationFn: (id) => api.delete(`/vaccines/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vaccines'] });
    },
  });
  return { deleteVaccine: mutation.mutate, isPending: mutation.isPending };
}
