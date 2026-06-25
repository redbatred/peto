/**
 * High-level notification helpers.
 *
 * Consumers can have multiple devices (PushToken table) → use the Expo SDK
 * batch sender keyed by userId. A business user has a single token field on
 * BusinessUser → use the lightweight direct sender. Both are best-effort and
 * never throw, so callers can `void` them without risking the request.
 */
import { prisma } from '@/prisma/client';
import { env } from '@/config/env';
import { sendExpoPush, sendExpoPushDataOnly } from './push';
import { sendPushNotifications } from './pushNotifications';

// In tests these run fire-and-forget after the request resolves; skip them so
// their background queries can't race the per-test table truncation.
const skip = env.NODE_ENV === 'test';

function notifTypeFromData(data?: Record<string, string>): string {
  const s = data?.screen;
  if (s === 'order' || s === 'orders') return 'order';
  if (s === 'appointment' || s === 'booking') return 'booking';
  if (s === 'edit-reminder' || s === 'reminder') return 'reminder';
  if (s === 'chat') return 'message';
  return 'general';
}

/**
 * Persist an in-app notification (the bell inbox). Every event push records one
 * so there's a full read/unread history, independent of OS push delivery.
 */
export async function recordNotification(input: {
  userId?: string; clinicId?: string; title: string; body: string; data?: Record<string, string>;
}): Promise<void> {
  if (skip || (!input.userId && !input.clinicId)) return;
  try {
    await prisma.notification.create({
      data: {
        userId: input.userId ?? null,
        clinicId: input.clinicId ?? null,
        type: notifTypeFromData(input.data),
        title: input.title,
        body: input.body,
        data: input.data ?? undefined,
      },
    });
  } catch (err) {
    console.error('[notify] recordNotification failed:', err);
  }
}

/** Notify a pet owner across all their registered devices. */
export async function notifyUser(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>,
  categoryId?: string,
): Promise<void> {
  void recordNotification({ userId, title, body, data });
  if (skip) return;
  try {
    await sendPushNotifications([{ userId, title, body, data, categoryId }]);
  } catch (err) {
    console.error('[notify] notifyUser failed:', err);
  }
}

/** Booking/appointment push to a pet owner, gated by their notifyBookings pref. */
export async function notifyUserBooking(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> {
  void recordNotification({ userId, title, body, data });
  if (skip) return;
  try {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { notifyBookings: true } });
    if (!u?.notifyBookings) return;
    await sendPushNotifications([{ userId, title, body, data }]);
  } catch (err) {
    console.error('[notify] notifyUserBooking failed:', err);
  }
}

/**
 * Chat-message push, platform-aware.
 * - iOS (and unknown platform): normal push carrying the 'message' category,
 *   which iOS renders inline (reply / mark as read) natively in every state.
 * - Android: a truly-silent DATA-ONLY push. The app's background task receives
 *   it and presents the notification via Notifee, which renders the action
 *   buttons reliably in every state (expo-notifications can't for remote pushes
 *   in the Android background). `data` carries screen/conversationId/audience.
 */
async function sendChatPushes(
  devices: { token: string; platform: string | null }[],
  title: string,
  body: string,
  data: Record<string, string>,
  unreadTotal: number,
): Promise<void> {
  await Promise.all(
    devices.map((d) =>
      d.platform === 'android'
        ? // Android: the count rides in the data so Notifee can set the badge.
          sendExpoPushDataOnly(d.token, { type: 'chat_message', title, body, ...data, unreadTotal: String(unreadTotal) })
        : // iOS: the `badge` field sets the app-icon count natively.
          sendExpoPush(d.token, title, body, data, 'message', unreadTotal),
    ),
  );
}

/** Chat-message push to a pet owner across all their devices (platform-aware). */
export async function notifyMessageUser(
  userId: string,
  title: string,
  body: string,
  data: Record<string, string>,
  unreadTotal = 0,
): Promise<void> {
  if (skip) return;
  try {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { notifyMessages: true } });
    if (!u?.notifyMessages) return;
    const devices = await prisma.pushToken.findMany({
      where: { userId },
      select: { token: true, platform: true },
    });
    await sendChatPushes(devices, title, body, data, unreadTotal);
  } catch (err) {
    console.error('[notify] notifyMessageUser failed:', err);
  }
}

/** Chat-message push to a clinic's business owner (single device, platform-aware). */
export async function notifyMessageClinic(
  clinicId: string,
  title: string,
  body: string,
  data: Record<string, string>,
  unreadTotal = 0,
): Promise<void> {
  if (skip) return;
  try {
    const bu = await prisma.businessUser.findUnique({
      where: { clinicId },
      select: { pushToken: true, pushPlatform: true, notifyMessages: true },
    });
    if (bu?.pushToken && bu.notifyMessages) {
      await sendChatPushes([{ token: bu.pushToken, platform: bu.pushPlatform }], title, body, data, unreadTotal);
    }
  } catch (err) {
    console.error('[notify] notifyMessageClinic failed:', err);
  }
}

/** Notify the business owner of a clinic (single device). */
export async function notifyClinic(
  clinicId: string,
  title: string,
  body: string,
  data?: Record<string, string>,
  categoryId?: string,
): Promise<void> {
  void recordNotification({ clinicId, title, body, data });
  if (skip) return;
  try {
    const businessUser = await prisma.businessUser.findUnique({
      where:  { clinicId },
      select: { pushToken: true, notifyBookings: true },
    });
    if (businessUser?.pushToken && businessUser.notifyBookings) {
      await sendExpoPush(businessUser.pushToken, title, body, data, categoryId);
    }
  } catch (err) {
    console.error('[notify] notifyClinic failed:', err);
  }
}
