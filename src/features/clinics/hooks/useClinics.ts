import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type { Clinic } from '@/types';

export interface NearLocation {
  latitude: number;
  longitude: number;
}

/**
 * Clinic list. Pass `near` to have the server compute each clinic's `distanceKm`
 * and sort nearest-first ("Near Me"). Raw coordinates are never returned, so the
 * gated clinic address stays hidden; only the distance comes back.
 */
export function useClinics(near?: NearLocation | null) {
  const { data, isLoading } = useQuery<Clinic[]>({
    queryKey: ['clinics', near?.latitude ?? null, near?.longitude ?? null],
    queryFn: () => {
      if (!near) return api.get<Clinic[]>('/clinics');
      const params = new URLSearchParams({
        lat: String(near.latitude),
        lng: String(near.longitude),
        sort: 'distance',
      });
      return api.get<Clinic[]>(`/clinics?${params}`);
    },
    staleTime: 5 * 60_000, // clinics rarely change - cache 5 min
  });
  return { clinics: data ?? [], isLoading };
}
