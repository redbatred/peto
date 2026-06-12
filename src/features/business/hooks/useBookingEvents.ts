import { useQuery } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { AppointmentEvent } from '@/types';

/** Timeline events for a booking, for the detail screen's status history. */
export function useBookingEvents(id?: string) {
  const { data, isLoading } = useQuery<AppointmentEvent[]>({
    queryKey: ['business-booking-events', id],
    queryFn:  () => bizApi.get<AppointmentEvent[]>(`/business/bookings/${id}/events`),
    enabled:  !!id,
    staleTime: 10_000,
  });
  return { events: data ?? [], isLoading };
}
