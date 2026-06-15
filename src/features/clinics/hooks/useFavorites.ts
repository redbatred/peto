import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Clinic } from '@/types';

/** The signed-in user's saved clinics. */
export function useFavorites(enabled = true) {
  const { data, isLoading, isError, refetch, isRefetching } = useQuery<Clinic[]>({
    queryKey: ['clinics', 'favorites'],
    queryFn: () => api.get<Clinic[]>('/clinics/favorites'),
    enabled,
    staleTime: 60_000,
  });
  return { favorites: data ?? [], isLoading, isError, refetch, isRefetching };
}

/**
 * Toggle a clinic favorite with optimistic updates across every clinic cache
 * (list, detail, favorites), rolling back on failure.
 */
export function useToggleFavorite() {
  const qc = useQueryClient();

  return useCallback(async (clinicId: string, next: boolean) => {
    // Patch any cached clinic list (['clinics', ...]) + the detail entry.
    const lists = qc.getQueriesData<Clinic[]>({ queryKey: ['clinics'] });
    lists.forEach(([key, value]) => {
      if (!Array.isArray(value)) return;
      qc.setQueryData<Clinic[]>(key, value.map((c) => (c.id === clinicId ? { ...c, isFavorite: next } : c)));
    });
    qc.setQueryData<Clinic>(['clinic', clinicId], (prev) => (prev ? { ...prev, isFavorite: next } : prev));

    try {
      if (next) await api.post(`/clinics/${clinicId}/favorite`);
      else await api.delete(`/clinics/${clinicId}/favorite`);
    } catch {
      // Roll back by refetching the affected caches.
      qc.invalidateQueries({ queryKey: ['clinics'] });
      qc.invalidateQueries({ queryKey: ['clinic', clinicId] });
      return;
    }
    // Keep the favorites list authoritative.
    qc.invalidateQueries({ queryKey: ['clinics', 'favorites'] });
  }, [qc]);
}
