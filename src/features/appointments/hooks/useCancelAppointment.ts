import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { Appointment } from '@/types';

export function useCancelAppointment() {
  const queryClient = useQueryClient();

  const mutation = useMutation<Appointment, ApiError, string>({
    mutationFn: (id) => api.patch<Appointment>(`/appointments/${id}/cancel`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });

  return {
    cancelAppointment: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
