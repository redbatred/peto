import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { ensureMessageCategory } from '@/lib/notifications/messageActions';

/**
 * Android notification channel id. Pushes MUST send this as `channelId` so the
 * notification inherits the channel's sound / vibration / lock-screen / badge
 * behaviour. Keep in sync with the server (`utils/push*.ts`).
 */
export const ANDROID_CHANNEL_ID = 'peto-default';

/**
 * Create (idempotently) a fully-configured Android channel. Channel settings are
 * LOCKED by the OS after first creation, so we use a fresh id to escape any
 * older, weakly-configured `default` channel left by earlier builds, and delete
 * that legacy channel. MAX importance + sound + vibration + public lock screen
 * + badge are what make the notification actually ring, buzz and show.
 */
export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Peto',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
    enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    showBadge: true,
    lightColor: '#16B3A6',
  });
  // Tidy up channels we don't use so the system settings only list "Peto" +
  // "Messages": the legacy weakly-configured `default`, and Expo's auto-created
  // `miscellaneous` fallback (we always send an explicit channelId).
  await Notifications.deleteNotificationChannelAsync('default').catch(() => undefined);
  await Notifications.deleteNotificationChannelAsync('miscellaneous').catch(() => undefined);
}

/**
 * Requests push-notification permission (if not already granted), sets up the
 * Android channel, and returns the Expo push token - or null if unavailable.
 */
export async function registerPushNotifications(): Promise<string | null> {
  // `Constants.isDevice` was removed in SDK 50+; use expo-device, or the
  // consumer app silently mints no token (real devices return undefined here).
  if (!Device.isDevice) return null;

  await ensureAndroidChannel();
  // Register the interactive "message" category so chat pushes show inline
  // reply + mark-as-read actions (the push carries categoryId: 'message').
  await ensureMessageCategory();

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId: easProjectId() });
    return tokenData.data;
  } catch {
    return null;
  }
}

/**
 * The EAS project id is required by `getExpoPushTokenAsync` in standalone builds
 * (Expo Go can infer it, a compiled app often cannot). Resolve it from the
 * embedded manifest, falling back to the literal id so token minting never fails.
 */
export function easProjectId(): string {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId ??
    '44051c99-5e53-466e-b8d8-de60543e7677'
  );
}
