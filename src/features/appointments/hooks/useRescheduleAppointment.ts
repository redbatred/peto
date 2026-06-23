import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import { notifyBookingAction } from '@/lib/bookingToasts';
import type { Appointment } from '@/types';

interface RescheduleVars {
  id:       string;
  startsAt: string; // ISO with offset
}

/** Move an upcoming (pending/confirmed) appointment to a new time. */
export function useRescheduleAppointment() {
  const queryClient = useQueryClient();
  const mutation = useMutation<Appointment, ApiError, RescheduleVars>({
    mutationFn: ({ id, startsAt }) =>
      api.patch<Appointment>(`/appointments/${id}/reschedule`, { startsAt }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      notifyBookingAction('rescheduled');
    },
  });
  return {
    reschedule: mutation.mutate,
    isPending:  mutation.isPending,
    error:      mutation.error?.message ?? null,
  };
}
