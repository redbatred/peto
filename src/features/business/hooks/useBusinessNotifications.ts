import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { useRouter, usePathname } from 'expo-router';
import { isActiveConversation } from '@/lib/notifications/activeConversation';

// Foreground display (business app): show banners + sound, EXCEPT for the
// conversation that's currently open on screen.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data as { screen?: string; conversationId?: string } | undefined;
    const suppress = data?.screen === 'chat' && isActiveConversation(data?.conversationId);
    return {
      shouldShowBanner: !suppress,
      shouldShowList:   !suppress,
      shouldPlaySound:  !suppress,
      shouldSetBadge:   false,
    };
  },
});

/**
 * Routes notification taps for the business app. Token registration is handled
 * separately by `useBusinessPushToken`; this hook owns the foreground handler
 * and deep-link routing for booking + chat notifications.
 */
export function useBusinessNotifications() {
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { screen?: string; appointmentId?: string; conversationId?: string; orderId?: string }
        | undefined;
      if (!data?.screen) return;

      if (data.screen === 'booking' && data.appointmentId) {
        router.push(`/(business)/booking/${data.appointmentId}` as any);
      } else if (data.screen === 'orders') {
        // Deep-link straight to the specific order's record when we have its id.
        router.push((data.orderId ? `/(business)/order-record/${data.orderId}` : '/(business)/orders') as any);
      } else if (data.screen === 'chat' && data.conversationId) {
        // Replace an open chat (Back -> conversation list), else push.
        const href = `/business-chat/${data.conversationId}` as any;
        if (pathRef.current?.startsWith('/business-chat/')) router.replace(href);
        else router.push(href);
      }
    });

    return () => sub.remove();
  }, [router]);
}
