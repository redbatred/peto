import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { api } from '@/lib/apiClient';
import type { BusyInterval } from '../availability';

interface AvailabilityResponse {
  date: string;
  busy: BusyInterval[];
}

/**
 * Busy time intervals for a clinic on a given day, so the booking UI can disable
 * slots that are already taken. Only queries once both a clinic and date exist.
 */
export function useClinicAvailability(clinicId?: string, date?: Date) {
  const dateStr = date ? format(date, 'yyyy-MM-dd') : undefined;

  const { data, isLoading } = useQuery<AvailabilityResponse>({
    queryKey: ['clinic-availability', clinicId, dateStr],
    queryFn:  () => api.get<AvailabilityResponse>(`/clinics/${clinicId}/availability?date=${dateStr}`),
    enabled:  !!clinicId && !!dateStr,
    staleTime: 30_000,
  });

  return { busy: data?.busy ?? [], isLoading };
}
