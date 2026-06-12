import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Appointment } from '@/types';

export interface UpdateAppointmentVars {
  id:     string;
  notes?: string;
}

/** Consumers can edit only their own notes; status outcomes are clinic-only. */
export function useUpdateAppointment() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Appointment, ApiError, UpdateAppointmentVars>({
    mutationFn: ({ id, notes }) => api.patch<Appointment>(`/appointments/${id}/notes`, { notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
  return {
    updateAppointment: mutation.mutate,
    isPending:         mutation.isPending,
    error:             mutation.error?.message ?? null,
  };
}
