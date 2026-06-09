import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';

export function useDeleteMedicalRecord() {
  const queryClient = useQueryClient();
  const mutation = useMutation<void, ApiError, { id: string }>({
    mutationFn: ({ id }) => api.delete(`/medical-records/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
    },
  });
  return {
    deleteRecord: mutation.mutate,
    isPending:    mutation.isPending,
  };
}
