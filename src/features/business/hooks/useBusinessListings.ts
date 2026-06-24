import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import type { Listing } from '@/types';

export type ListingPayload = Omit<Listing, 'id' | 'clinicId' | 'createdAt'>;

export function useBusinessListings() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery<Listing[]>({
    queryKey: ['business-listings'],
    queryFn:  () => bizApi.get<Listing[]>('/business/listings'),
    staleTime: 60_000,
  });

  const createListing = useMutation({
    mutationFn: (body: ListingPayload) => bizApi.post<Listing>('/business/listings', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-listings'] }),
  });

  const updateListing = useMutation({
    mutationFn: ({ id, ...body }: Partial<ListingPayload> & { id: string }) =>
      bizApi.patch<Listing>(`/business/listings/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-listings'] }),
  });

  const deleteListing = useMutation({
    mutationFn: (id: string) => bizApi.delete<void>(`/business/listings/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-listings'] }),
  });

  return {
    listings: data ?? [],
    isLoading,
    isError,
    refetch,
    createListing: createListing.mutate,
    isCreating: createListing.isPending,
    updateListing: updateListing.mutate,
    isUpdating: updateListing.isPending,
    deleteListing: deleteListing.mutate,
    isDeleting: deleteListing.isPending,
  };
}
