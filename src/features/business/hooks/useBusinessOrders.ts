import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { Order, OrderStatus } from '@/types';

export function useBusinessOrders() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery<Order[]>({
    queryKey: ['business-orders'],
    queryFn:  () => bizApi.get<Order[]>('/business/orders'),
    staleTime: 30_000,
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      bizApi.patch<Order>(`/business/orders/${id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business-orders'] });
      // A fulfilled/cancelled order changes the customer's standing + stock.
      qc.invalidateQueries({ queryKey: ['business-customers'] });
      qc.invalidateQueries({ queryKey: ['business-listings'] });
    },
  });

  const setPaid = useMutation({
    mutationFn: ({ id, paid }: { id: string; paid: boolean }) =>
      bizApi.patch<Order>(`/business/orders/${id}/paid`, { paid }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-orders'] }),
  });

  return {
    orders: data ?? [],
    isLoading,
    isError,
    refetch,
    setStatus: setStatus.mutate,
    setPaid: setPaid.mutate,
    isUpdating: setStatus.isPending || setPaid.isPending,
  };
}
