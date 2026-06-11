import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { bizApi } from '@/lib/apiClient';
import { easProjectId } from '@/lib/registerPushNotifications';

/**
 * Registers the device for Expo push notifications and stores the token
 * on the business user's server record. Call once from the business layout.
 */
export function useBusinessPushToken() {
  useEffect(() => {
    void registerToken();
  }, []);
}

async function registerToken() {
  try {
    if (!Device.isDevice) return; // simulators don't support push

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    const finalStatus =
      existing === 'granted'
        ? existing
        : (await Notifications.requestPermissionsAsync()).status;

    if (finalStatus !== 'granted') return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: easProjectId() });

    await bizApi.post<void>('/business/push-token', { token });
  } catch {
    // best-effort - never crash the app
  }
}
