import { useQuery } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { BusinessBooking } from '@/types';

export function useBusinessBookings(status?: string) {
  const endpoint = status
    ? `/business/bookings?status=${status}`
    : '/business/bookings';
  const { data, isLoading, isError, refetch } = useQuery<BusinessBooking[]>({
    queryKey: ['business-bookings', status ?? 'all'],
    queryFn:  () => bizApi.get<BusinessBooking[]>(endpoint),
    staleTime: 30_000,
  });
  return { bookings: data ?? [], isLoading, isError, refetch };
}
