import notifee from '@notifee/react-native';

/**
 * Sets the app-icon unread badge. Uses Notifee, which maps to the native iOS
 * badge and to the launcher badge on Android launchers that support counts
 * (others show a dot). Best-effort + clamped to >= 0. No-op if the native module
 * is unavailable (e.g. an OTA reaching a build without Notifee).
 */
export async function setAppBadge(count: number): Promise<void> {
  try {
    await notifee.setBadgeCount(Math.max(0, Math.floor(count)));
  } catch {
    /* best-effort */
  }
}
