import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import { notifyBookingAction } from '@/lib/bookingToasts';
import type { Appointment } from '@/types';

interface CancelVars {
  id:      string;
  reason?: string;
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();

  const mutation = useMutation<Appointment, ApiError, string | CancelVars>({
    mutationFn: (arg) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg;
      return api.patch<Appointment>(`/appointments/${id}/cancel`, reason ? { reason } : {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      notifyBookingAction('cancelled');
    },
  });

  return {
    cancelAppointment: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
