import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Listing, Order } from '@/types';

/** A store's public, available products. */
export function useClinicListings(clinicId: string) {
  return useQuery<Listing[]>({
    queryKey: ['clinic-listings', clinicId],
    queryFn:  () => api.get<Listing[]>(`/clinics/${clinicId}/listings`),
    enabled:  !!clinicId,
    staleTime: 60_000,
  });
}

/** The signed-in customer's orders. */
export function useMyOrders() {
  return useQuery<Order[]>({
    queryKey: ['orders'],
    queryFn:  () => api.get<Order[]>('/orders'),
    staleTime: 30_000,
  });
}

export interface PlaceOrderInput {
  clinicId: string;
  items: Array<{ listingId: string; qty: number }>;
  note?: string;
}

export function usePlaceOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PlaceOrderInput) => api.post<Order>('/orders', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  });
}

export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.patch<Order>(`/orders/${id}/cancel`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  });
}
