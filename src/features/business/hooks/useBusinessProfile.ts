import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bizApi } from '@/lib/apiClient';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import type { Clinic } from '@/types';

export function useBusinessProfile() {
  const { accessToken, updateClinic } = useBusinessAuthStore();
  const { data, isLoading, isError } = useQuery<Clinic>({
    queryKey: ['business-profile'],
    queryFn:  () => bizApi.get<Clinic>('/business/profile'),
    enabled:  !!accessToken,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  useEffect(() => {
    if (data) updateClinic(data);
  }, [data, updateClinic]);
  return { isLoading, isError };
}
