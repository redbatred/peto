import { useEffect } from 'react';
import { setAppBadge } from '@/lib/notifications/badge';
import { useConversations, useBusinessConversations } from './hooks';

/**
 * Keeps the app-icon badge in sync with the total unread message count while the
 * app is open. The conversation list is the source of truth (it carries a live
 * per-conversation unreadCount and refetches on a short interval + realtime
 * events), so reading a thread clears the badge automatically. Background updates
 * are handled by the push itself (iOS `badge` field / Notifee on Android).
 *
 * Mount the matching variant in the consumer vs business root layout.
 */
function useBadgeSync(conversations: { unreadCount?: number }[] | undefined): void {
  const total = (conversations ?? []).reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
  useEffect(() => {
    if (conversations) void setAppBadge(total);
  }, [conversations, total]);
}

/** Consumer side: sync the badge from the pet owner's conversations. */
export function useConsumerUnreadBadge(): void {
  const { data } = useConversations();
  useBadgeSync(data);
}

/** Business side: sync the badge from the clinic's conversations. */
export function useBusinessUnreadBadge(): void {
  const { data } = useBusinessConversations();
  useBadgeSync(data);
}
