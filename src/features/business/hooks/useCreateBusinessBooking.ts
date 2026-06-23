import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi, ApiError } from '@/lib/apiClient';
import { notifyBookingAction } from '@/lib/bookingToasts';
import type { AppointmentType, BusinessBooking } from '@/types';

export interface CreateBookingVars {
  petId: string;
  serviceId: string;
  type: AppointmentType;
  startsAt: string; // ISO
  notes?: string;
}

export function useCreateBusinessBooking() {
  const queryClient = useQueryClient();

  const mutation = useMutation<BusinessBooking, ApiError, CreateBookingVars>({
    mutationFn: (vars) => bizApi.post<BusinessBooking>('/business/bookings', vars),
    onSuccess: (data) => {
      // The new booking affects the bookings list, pet history, and customer stats.
      queryClient.invalidateQueries({ queryKey: ['business-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['business-pets'] });
      queryClient.invalidateQueries({ queryKey: ['business-customers'] });
      notifyBookingAction('created', { service: data.service?.name, pet: data.pet?.name });
    },
  });

  return {
    createBooking: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
