import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';

export function useDeleteAppointment() {
  const queryClient = useQueryClient();
  const mutation = useMutation<void, ApiError, string>({
    mutationFn: (id) => api.delete(`/appointments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
  return { deleteAppointment: mutation.mutate, isPending: mutation.isPending };
}
