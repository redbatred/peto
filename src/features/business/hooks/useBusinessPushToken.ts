import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { bizApi } from '@/lib/apiClient';
import { easProjectId, ensureAndroidChannel } from '@/lib/registerPushNotifications';
import { ensureMessageCategory } from '@/lib/notifications/messageActions';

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

    await ensureAndroidChannel();
    await ensureMessageCategory();

    const { status: existing } = await Notifications.getPermissionsAsync();
    const finalStatus =
      existing === 'granted'
        ? existing
        : (await Notifications.requestPermissionsAsync()).status;

    if (finalStatus !== 'granted') return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: easProjectId() });

    await bizApi.post<void>('/business/push-token', { token, platform: Platform.OS });
  } catch {
    // best-effort - never crash the app
  }
}
