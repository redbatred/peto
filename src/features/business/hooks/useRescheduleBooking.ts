import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi, ApiError } from '@/lib/apiClient';
import { notifyBookingAction } from '@/lib/bookingToasts';
import type { BusinessBooking } from '@/types';

interface RescheduleVars {
  id:       string;
  startsAt: string; // ISO
}

export function useRescheduleBooking() {
  const qc = useQueryClient();
  const mutation = useMutation<BusinessBooking, ApiError, RescheduleVars>({
    mutationFn: ({ id, startsAt }) =>
      bizApi.patch<BusinessBooking>(`/business/bookings/${id}/reschedule`, { startsAt }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['business-bookings'] });
      notifyBookingAction('rescheduled', { service: data.service?.name, pet: data.pet?.name });
    },
  });
  return { reschedule: mutation.mutate, isPending: mutation.isPending, error: mutation.error?.message ?? null };
}
