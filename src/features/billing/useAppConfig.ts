import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';

export interface AppConfig {
  /** When true the admin has made everything free; show promo, charge nothing. */
  freeMode: boolean;
  /** Platform commission percent on bookings (ignored while freeMode is on). */
  commissionPct: number;
}

const DEFAULT: AppConfig = { freeMode: false, commissionPct: 10 };

/** Global app config (free mode + commission), refreshed from the server. */
export function useAppConfig(): AppConfig {
  const { data } = useQuery<AppConfig>({
    queryKey: ['app-config'],
    queryFn: () => api.get<AppConfig>('/config'),
    staleTime: 5 * 60_000,
  });
  return data ?? DEFAULT;
}
