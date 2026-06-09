import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Reminder } from '@/types';

export function useReminders(petId?: string) {
  const url = petId ? `/reminders?petId=${petId}` : '/reminders';
  const { data, isLoading, isError, refetch } = useQuery<Reminder[]>({
    queryKey: petId ? ['reminders', petId] : ['reminders'],
    queryFn:  () => api.get<Reminder[]>(url),
  });
  return { reminders: data ?? [], isLoading, isError, refetch };
}
