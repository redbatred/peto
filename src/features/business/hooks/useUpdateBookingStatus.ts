import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { BusinessBooking, AppointmentStatus } from '@/types';

interface UpdateStatusVars {
  id: string;
  status: AppointmentStatus;
  /** Optional note, e.g. why a pending request was declined. */
  reason?: string;
}

export function useUpdateBookingStatus() {
  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: ({ id, status, reason }: UpdateStatusVars) =>
      bizApi.patch<BusinessBooking>(`/business/bookings/${id}/status`, { status, reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business-bookings'] });
    },
  });
  return { updateStatus: mutate, isPending };
}
