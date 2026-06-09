import { useQuery } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { BusinessCustomer } from '@/types';

export function useBusinessCustomers() {
  const { data, isLoading, isError, refetch } = useQuery<BusinessCustomer[]>({
    queryKey: ['business-customers'],
    queryFn:  () => bizApi.get<BusinessCustomer[]>('/business/customers'),
    staleTime: 60_000,
    retry: 1,
  });
  return { customers: data ?? [], isLoading, isError, refetch };
}
