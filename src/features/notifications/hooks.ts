import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, bizApi } from '@/lib/apiClient';
import type { AppNotification } from '@/types';

interface Feed { items: AppNotification[]; unread: number }

/** The signed-in user's persisted notification inbox. */
export function useNotifications() {
  const qc = useQueryClient();
  const q = useQuery<Feed>({
    queryKey: ['notifications-feed'],
    queryFn:  () => api.get<Feed>('/notifications'),
    staleTime: 15_000,
  });
  const markAllRead = useMutation({
    mutationFn: () => api.post<{ ok: true }>('/notifications/read-all', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications-feed'] }),
  });
  return { items: q.data?.items ?? [], unread: q.data?.unread ?? 0, isLoading: q.isLoading, refetch: q.refetch, markAllRead: markAllRead.mutate };
}

/** The clinic's persisted notification inbox (business side). */
export function useBusinessNotificationsFeed() {
  const qc = useQueryClient();
  const q = useQuery<Feed>({
    queryKey: ['business-notifications-feed'],
    queryFn:  () => bizApi.get<Feed>('/business/notifications'),
    staleTime: 15_000,
  });
  const markAllRead = useMutation({
    mutationFn: () => bizApi.post<{ ok: true }>('/business/notifications/read-all', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-notifications-feed'] }),
  });
  return { items: q.data?.items ?? [], unread: q.data?.unread ?? 0, isLoading: q.isLoading, refetch: q.refetch, markAllRead: markAllRead.mutate };
}
