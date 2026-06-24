import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Listing, MarketplaceListing, Order, ListingType } from '@/types';

/** A store's public, available products. */
export function useClinicListings(clinicId: string) {
  return useQuery<Listing[]>({
    queryKey: ['clinic-listings', clinicId],
    queryFn:  () => api.get<Listing[]>(`/clinics/${clinicId}/listings`),
    enabled:  !!clinicId,
    staleTime: 60_000,
  });
}

/** A single product (with its store) for the product detail screen. */
export function useListing(id: string) {
  return useQuery<MarketplaceListing>({
    queryKey: ['listing', id],
    queryFn:  () => api.get<MarketplaceListing>(`/listings/${id}`),
    enabled:  !!id,
    staleTime: 60_000,
  });
}

/** Public marketplace feed: available products of a type across all stores. */
export function useMarketplaceListings(type: ListingType | null) {
  return useQuery<MarketplaceListing[]>({
    queryKey: ['marketplace-listings', type],
    queryFn:  () => api.get<MarketplaceListing[]>(`/listings${type ? `?type=${type}` : ''}`),
    enabled:  !!type,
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

/** A single order, for live tracking. */
export function useOrder(id: string) {
  return useQuery<Order>({
    queryKey: ['order', id],
    queryFn:  () => api.get<Order>(`/orders/${id}`),
    enabled:  !!id,
    staleTime: 10_000,
  });
}

export interface PlaceOrderInput {
  clinicId: string;
  items: Array<{ listingId: string; qty: number }>;
  fulfillment: 'pickup' | 'delivery';
  deliveryAddress?: string;
  paymentMethod: 'cash' | 'card';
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
