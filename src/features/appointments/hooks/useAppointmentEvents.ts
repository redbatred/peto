import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { AppointmentEvent } from '@/types';

/** Status-history events for one of the owner's own appointments. */
export function useAppointmentEvents(id?: string) {
  const { data, isLoading } = useQuery<AppointmentEvent[]>({
    queryKey: ['appointment-events', id],
    queryFn:  () => api.get<AppointmentEvent[]>(`/appointments/${id}/events`),
    enabled:  !!id,
    staleTime: 10_000,
  });
  return { events: data ?? [], isLoading };
}
