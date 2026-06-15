import Expo, { type ExpoPushMessage } from 'expo-server-sdk';
import { prisma } from '@/prisma/client';

const expo = new Expo();

export interface NotificationPayload {
  userId: string;
  title:  string;
  body:   string;
  data?:  Record<string, string>;
  /** Category id with interactive actions (e.g. 'message' for inline reply). */
  categoryId?: string;
}

export async function sendPushNotifications(
  notifications: NotificationPayload[],
): Promise<void> {
  if (notifications.length === 0) return;

  const userIds = [...new Set(notifications.map((n) => n.userId))];
  const tokenRows = await prisma.pushToken.findMany({
    where:  { userId: { in: userIds } },
    select: { userId: true, token: true },
  });

  if (tokenRows.length === 0) return;

  const messages: ExpoPushMessage[] = [];
  for (const notif of notifications) {
    const tokens = tokenRows
      .filter((t) => t.userId === notif.userId)
      .map((t) => t.token);
    for (const to of tokens) {
      if (!Expo.isExpoPushToken(to)) continue;
      messages.push({
        to,
        title:    notif.title,
        body:     notif.body,
        data:     notif.data ?? {},
        sound:    'default',
        priority: 'high',
        ...(notif.categoryId ? { categoryId: notif.categoryId } : {}),
        // Routes to the app's fully-configured Android channel (sound/vibration/
        // lock screen/badge). Must match ANDROID_CHANNEL_ID in the app.
        channelId: 'peto-default',
      });
    }
  }

  if (messages.length === 0) return;

  const chunks = expo.chunkPushNotifications(messages);
  for (const chunk of chunks) {
    try {
      await expo.sendPushNotificationsAsync(chunk);
    } catch {
      // silent - don't crash caller
    }
  }
}
