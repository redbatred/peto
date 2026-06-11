import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Requests push-notification permission (if not already granted), sets up the
 * Android channel, and returns the Expo push token - or null if unavailable.
 */
export async function registerPushNotifications(): Promise<string | null> {
  if (!Constants.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name:             'default',
      importance:       Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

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
