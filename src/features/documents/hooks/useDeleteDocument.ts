import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';

export function useDeleteDocument() {
  const queryClient = useQueryClient();

  const mutation = useMutation<void, ApiError, { id: string }>({
    mutationFn: ({ id }) => api.delete(`/documents/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });

  return {
    deleteDocument: mutation.mutate,
    isPending:      mutation.isPending,
  };
}
