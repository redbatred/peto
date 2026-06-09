import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Reminder } from '@/types';

export interface UpdateReminderVars {
  id:      string;
  kind?:   string;
  title?:  string;
  dueAt?:  string;
  status?: string;
  notes?:  string;
}

export function useUpdateReminder() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Reminder, ApiError, UpdateReminderVars>({
    mutationFn: ({ id, ...data }) => api.patch<Reminder>(`/reminders/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
  });
  return {
    updateReminder: mutation.mutate,
    isPending:      mutation.isPending,
    error:          mutation.error?.message ?? null,
  };
}
