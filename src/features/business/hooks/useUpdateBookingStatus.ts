import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { BusinessBooking, AppointmentStatus } from '@/types';

export function useUpdateBookingStatus() {
  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) =>
      bizApi.patch<BusinessBooking>(`/business/bookings/${id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business-bookings'] });
    },
  });
  return { updateStatus: mutate, isPending };
}
