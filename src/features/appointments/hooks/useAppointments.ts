import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Appointment } from '@/types';

export function useAppointments(petId?: string) {
  const url = petId ? `/appointments?petId=${petId}` : '/appointments';
  const { data, isLoading, isError, refetch } = useQuery<Appointment[]>({
    queryKey: petId ? ['appointments', petId] : ['appointments'],
    queryFn:  () => api.get<Appointment[]>(url),
  });
  return { appointments: data ?? [], isLoading, isError, refetch };
}
