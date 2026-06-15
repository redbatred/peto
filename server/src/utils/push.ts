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
        // Must match ANDROID_CHANNEL_ID in the app for sound/vibration/badge.
        channelId: 'peto-default',
      }),
    });
  } catch (err) {
    console.error('[push] Failed to send Expo push notification:', err);
  }
}
