import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import notifee from '@notifee/react-native';
import { useRouter, usePathname } from 'expo-router';
import { api } from '@/lib/apiClient';
import { setPushTokenRef } from '@/lib/pushTokenRef';
import { registerPushNotifications } from '@/lib/registerPushNotifications';
import { setChatNotificationNavigator } from '@/lib/notifications/messageActions';
import { isActiveConversation } from '@/lib/notifications/activeConversation';

// Foreground display (iOS): show banners + sound, EXCEPT for the conversation
// that's currently open on screen (you're already reading it).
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

export function usePushNotifications() {
  const router = useRouter();
  // Keep the current path in a ref so the (once-registered) listeners can decide
  // whether to replace the open chat or push a new one.
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  // Open a chat from a notification: if a chat is already on screen, REPLACE it
  // (so Back returns to the conversation list, not the previous chat); otherwise
  // push normally.
  const openChat = (conversationId: string) => {
    const onChat = pathRef.current?.startsWith('/chat/');
    const href = `/chat/${conversationId}` as any;
    if (onChat) router.replace(href);
    else router.push(href);
  };

  useEffect(() => {
    let tapSubscription: Notifications.Subscription | undefined;

    // Tapping the body of an Android (Notifee) chat notification routes here.
    setChatNotificationNavigator((data) => {
      if (data.conversationId) openChat(data.conversationId);
    });

    // Cold start from tapping a Notifee chat notification (Android, killed app).
    notifee
      .getInitialNotification()
      .then((initial) => {
        const data = initial?.notification?.data as { screen?: string; conversationId?: string } | undefined;
        if (data?.screen === 'chat' && data.conversationId) {
          router.push(`/chat/${data.conversationId}` as any);
        }
      })
      .catch(() => undefined);

    async function init() {
      const token = await registerPushNotifications();
      if (token) {
        setPushTokenRef(token);
        // platform lets the server tailor chat pushes (Android = silent push +
        // Notifee-presented notification for inline reply / mark-as-read).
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
            | { screen?: string; id?: string; appointmentId?: string; conversationId?: string; clinicId?: string; orderId?: string }
            | undefined;
          if (!data?.screen) return;

          const id = data.id ?? data.appointmentId ?? data.conversationId;

          if (data.screen === 'edit-reminder' && id) {
            router.push(`/edit-reminder?id=${id}` as any);
          } else if (data.screen === 'appointment' && id) {
            router.push(`/appointment/${id}` as any);
          } else if (data.screen === 'chat' && data.conversationId) {
            openChat(data.conversationId);
          } else if (data.screen === 'clinic' && data.clinicId) {
            router.push(`/clinic/${data.clinicId}` as any);
          } else if (data.screen === 'order' && data.orderId) {
            router.push(`/order/${data.orderId}` as any);
          }
        },
      );
    }

    init().catch(() => {});

    return () => {
      tapSubscription?.remove();
      setChatNotificationNavigator(null);
    };
  }, []);
}
