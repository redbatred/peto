import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Review } from '@/types';

export function useClinicReviews(clinicId: string) {
  const { data, isLoading, isError, refetch } = useQuery<Review[]>({
    queryKey: ['clinic-reviews', clinicId],
    queryFn:  () => api.get<Review[]>(`/clinics/${clinicId}/reviews`),
    staleTime: 60_000,
  });
  return { reviews: data ?? [], isLoading, isError, refetch };
}

interface SubmitReviewInput {
  clinicId: string;
  rating: number;
  comment?: string;
}

export function useSubmitReview() {
  const qc = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: ({ clinicId, rating, comment }: SubmitReviewInput) =>
      api.post<Review>(`/clinics/${clinicId}/reviews`, { rating, comment }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['clinic-reviews', variables.clinicId] });
      qc.invalidateQueries({ queryKey: ['clinic', variables.clinicId] });
    },
  });
  return {
    submitReview: mutate,
    isPending,
    error: error ? (error as Error).message : null,
  };
}
