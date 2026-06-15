import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { api } from '@/lib/apiClient';
import { setPushTokenRef } from '@/lib/pushTokenRef';
import { registerPushNotifications } from '@/lib/registerPushNotifications';

// Show banners + sound while the app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList:   true,
    shouldPlaySound:  true,
    shouldSetBadge:   false,
  }),
});

export function usePushNotifications() {
  const router = useRouter();

  useEffect(() => {
    let tapSubscription: Notifications.Subscription | undefined;

    async function init() {
      const token = await registerPushNotifications();
      if (token) {
        setPushTokenRef(token);
        // platform lets the server tailor chat pushes (Android needs data-only +
        // locally-presented notifications for inline reply / mark-as-read).
        await api.post('/push-tokens', { token, platform: Platform.OS });
      }

      // Handle notification tap (foreground or background → foreground)
      tapSubscription = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          // Only the default tap (on the notification body) navigates. The
          // inline "reply" / "mark as read" actions are handled headlessly by
          // messageActions.ts and must NOT open the app.
          if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

          const data = response.notification.request.content.data as
            | { screen?: string; id?: string; appointmentId?: string; conversationId?: string; clinicId?: string }
            | undefined;
          if (!data?.screen) return;

          const id = data.id ?? data.appointmentId ?? data.conversationId;

          if (data.screen === 'edit-reminder' && id) {
            router.push(`/edit-reminder?id=${id}` as any);
          } else if (data.screen === 'appointment' && id) {
            router.push(`/appointment/${id}` as any);
          } else if (data.screen === 'chat' && data.conversationId) {
            router.push(`/chat/${data.conversationId}` as any);
          } else if (data.screen === 'clinic' && data.clinicId) {
            router.push(`/clinic/${data.clinicId}` as any);
          }
        },
      );
    }

    init().catch(() => {});

    return () => {
      tapSubscription?.remove();
    };
  }, []);
}
