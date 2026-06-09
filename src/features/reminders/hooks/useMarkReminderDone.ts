import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Reminder } from '@/types';

export function useMarkReminderDone() {
  const queryClient = useQueryClient();

  const mutation = useMutation<Reminder, ApiError, string>({
    mutationFn: (id) => api.patch<Reminder>(`/reminders/${id}`, { status: 'done' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
  });

  return {
    markDone:  mutation.mutate,
    isPending: mutation.isPending,
    pendingId: mutation.variables ?? null,
  };
}
