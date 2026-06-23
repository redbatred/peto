import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import { notifyBookingAction, type BookingAction } from '@/lib/bookingToasts';
import type { BusinessBooking, AppointmentStatus } from '@/types';

interface UpdateStatusVars {
  id: string;
  status: AppointmentStatus;
  /** Optional note, e.g. why a pending request was declined. */
  reason?: string;
}

// Which status change earns the clinic an instant "it worked" toast.
const ACTION_BY_STATUS: Partial<Record<AppointmentStatus, BookingAction>> = {
  confirmed: 'confirmed',
  canceled: 'declined',
  completed: 'completed',
  no_show: 'no_show',
};

export function useUpdateBookingStatus() {
  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: ({ id, status, reason }: UpdateStatusVars) =>
      bizApi.patch<BusinessBooking>(`/business/bookings/${id}/status`, { status, reason }),
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: ['business-bookings'] });
      const action = ACTION_BY_STATUS[vars.status];
      if (action) notifyBookingAction(action, { service: data.service?.name, pet: data.pet?.name });
    },
  });
  return { updateStatus: mutate, isPending };
}
