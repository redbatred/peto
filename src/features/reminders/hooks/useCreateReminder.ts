import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Reminder } from '@/types';

export interface CreateReminderVars {
  petId:   string;
  kind:    string;
  title:   string;
  dueAt:   string;
  status?: string;
  notes?:  string;
}

export function useCreateReminder() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Reminder, ApiError, CreateReminderVars>({
    mutationFn: (vars) => api.post<Reminder>('/reminders', vars),
    onSuccess: (_reminder, vars) => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      queryClient.invalidateQueries({ queryKey: ['reminders', vars.petId] });
    },
  });
  return {
    createReminder: mutation.mutate,
    isPending:      mutation.isPending,
    error:          mutation.error?.message ?? null,
  };
}
