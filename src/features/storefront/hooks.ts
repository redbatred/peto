import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Listing, MarketplaceListing, Order, ListingType, SavedAddress, ProductReview } from '@/types';

export interface NewAddress {
  label: string;
  addressLine: string;
  city?: string;
  latitude: number;
  longitude: number;
}

/** The customer's saved delivery addresses (+ save / delete). */
export function useSavedAddresses() {
  const qc = useQueryClient();
  const query = useQuery<SavedAddress[]>({
    queryKey: ['addresses'],
    queryFn:  () => api.get<SavedAddress[]>('/addresses'),
    staleTime: 60_000,
  });
  const save = useMutation({
    mutationFn: (a: NewAddress) => api.post<SavedAddress>('/addresses', a),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete<void>(`/addresses/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  });
  return {
    addresses: query.data ?? [],
    isLoading: query.isLoading,
    saveAddress: save.mutateAsync,
    isSaving: save.isPending,
    deleteAddress: remove.mutate,
  };
}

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

/** A product's reviews (public). */
export function useProductReviews(id: string) {
  return useQuery<ProductReview[]>({
    queryKey: ['product-reviews', id],
    queryFn:  () => api.get<ProductReview[]>(`/listings/${id}/reviews`),
    enabled:  !!id,
    staleTime: 30_000,
  });
}

/** Submit (or update) a star rating for a product. */
export function useSubmitProductReview(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { rating: number; comment?: string }) =>
      api.post<ProductReview>(`/listings/${id}/reviews`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['product-reviews', id] });
      qc.invalidateQueries({ queryKey: ['listing', id] });
      qc.invalidateQueries({ queryKey: ['marketplace-listings'] });
    },
  });
}

/** Free-text product search across every store (name match), for the discovery search. */
export function useProductSearch(query: string) {
  const q = query.trim();
  return useQuery<MarketplaceListing[]>({
    queryKey: ['product-search', q],
    queryFn:  () => api.get<MarketplaceListing[]>(`/listings?q=${encodeURIComponent(q)}`),
    enabled:  q.length >= 2,
    staleTime: 30_000,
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
  deliveryLat?: number;
  deliveryLng?: number;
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
