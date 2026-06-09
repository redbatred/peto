import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';

// Show banners + sound while the business app is foregrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList:   true,
    shouldPlaySound:  true,
    shouldSetBadge:   false,
  }),
});

/**
 * Routes notification taps for the business app. Token registration is handled
 * separately by `useBusinessPushToken`; this hook owns the foreground handler
 * and deep-link routing for booking + chat notifications.
 */
export function useBusinessNotifications() {
  const router = useRouter();

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { screen?: string; appointmentId?: string; conversationId?: string }
        | undefined;
      if (!data?.screen) return;

      if (data.screen === 'booking' && data.appointmentId) {
        router.push(`/(business)/booking/${data.appointmentId}` as any);
      } else if (data.screen === 'chat' && data.conversationId) {
        router.push(`/business-chat/${data.conversationId}` as any);
      }
    });

    return () => sub.remove();
  }, [router]);
}
