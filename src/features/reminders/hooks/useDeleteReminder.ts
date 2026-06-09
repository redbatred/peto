import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';

export function useDeleteReminder() {
  const queryClient = useQueryClient();
  const mutation = useMutation<void, ApiError, string>({
    mutationFn: (id) => api.delete(`/reminders/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
  });
  return { deleteReminder: mutation.mutate, isPending: mutation.isPending };
}
