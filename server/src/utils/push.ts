const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

function isExpoToken(token: string): boolean {
  return token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[');
}

/**
 * Sends a DATA-ONLY (silent) push: no title/body AND no channelId, so neither
 * Android nor iOS displays anything itself. Used for chat on Android: the app's
 * background task receives this and presents the notification via Notifee, which
 * renders the inline reply / mark-as-read actions reliably in every app state
 * (expo-notifications can't render actions for remote pushes in the Android
 * background). `_contentAvailable` + high priority wake the app promptly.
 *
 * NB: including `channelId` here makes Android display an (empty) notification
 * itself - keep it omitted so the push stays truly silent.
 */
export async function sendExpoPushDataOnly(
  token: string,
  data: Record<string, unknown>,
): Promise<void> {
  if (!isExpoToken(token)) return;
  try {
    await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: token,
        data,
        _contentAvailable: true,
        priority: 'high',
      }),
    });
  } catch (err) {
    console.error('[push] Failed to send data-only push:', err);
  }
}

/**
 * Sends a push notification via Expo's push service.
 * Best-effort: logs errors but never throws.
 */
export async function sendExpoPush(
  token: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
  /**
   * Notification category id, e.g. 'message'. The app registers categories with
   * interactive actions (inline reply / mark as read); the OS only renders those
   * actions when the push carries the matching categoryId.
   */
  categoryId?: string,
  /** iOS app-icon badge count. iOS sets it natively from this field. */
  badge?: number,
): Promise<void> {
  if (!token.startsWith('ExponentPushToken[') && !token.startsWith('ExpoPushToken[')) {
    return; // not a valid Expo push token - skip silently
  }
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept:         'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: token,
        title,
        body,
        data: data ?? {},
        sound: 'default',
        priority: 'high',
        ...(categoryId ? { categoryId } : {}),
        ...(typeof badge === 'number' ? { badge } : {}),
        // Must match ANDROID_CHANNEL_ID in the app for sound/vibration/badge.
        channelId: 'peto-default',
      }),
    });
  } catch (err) {
    console.error('[push] Failed to send Expo push notification:', err);
  }
}
