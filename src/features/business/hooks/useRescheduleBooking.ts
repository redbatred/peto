import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi, ApiError } from '@/lib/apiClient';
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business-bookings'] });
    },
  });
  return { reschedule: mutation.mutate, isPending: mutation.isPending, error: mutation.error?.message ?? null };
}
