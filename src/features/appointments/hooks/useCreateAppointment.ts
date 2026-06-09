import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Appointment } from '@/types';

export interface CreateAppointmentVars {
  petId:     string;
  clinicId:  string;
  serviceId: string;
  type:      string;
  startsAt:  string;
  notes?:    string;
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Appointment, ApiError, CreateAppointmentVars>({
    mutationFn: (vars) => api.post<Appointment>('/appointments', vars),
    onSuccess: (_apt, vars) => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments', vars.petId] });
    },
  });
  return {
    createAppointment: mutation.mutate,
    isPending:         mutation.isPending,
    error:             mutation.error?.message ?? null,
  };
}
