import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Appointment, AppointmentStatus } from '@/types';

export interface UpdateAppointmentVars {
  id:      string;
  status?: AppointmentStatus;
  notes?:  string;
}

export function useUpdateAppointment() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Appointment, ApiError, UpdateAppointmentVars>({
    mutationFn: ({ id, ...data }) => api.patch<Appointment>(`/appointments/${id}`, data),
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
