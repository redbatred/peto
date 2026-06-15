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
import { sendExpoPush } from './push';
import { sendPushNotifications } from './pushNotifications';

// In tests these run fire-and-forget after the request resolves; skip them so
// their background queries can't race the per-test table truncation.
const skip = env.NODE_ENV === 'test';

/** Notify a pet owner across all their registered devices. */
export async function notifyUser(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>,
  categoryId?: string,
): Promise<void> {
  if (skip) return;
  try {
    await sendPushNotifications([{ userId, title, body, data, categoryId }]);
  } catch (err) {
    console.error('[notify] notifyUser failed:', err);
  }
}

/**
 * Chat-message push. Normal (visible) push carrying the 'message' category.
 * iOS renders the inline reply / mark-as-read actions natively in every state;
 * Android shows them in the foreground and a plain notification (tap to open the
 * chat) in the background - that's a known expo-notifications limitation for
 * remote pushes. `data` carries screen/conversationId/audience.
 *
 * NOTE: the data-only + locally-presented-notification workaround for Android
 * background actions was tried and reverted - it surfaced as empty notifications
 * on-device and couldn't be verified remotely. Reliable delivery wins. Full
 * Android-background actions would need Notifee in a custom build (see push notes).
 */
async function sendChatPushes(
  devices: { token: string; platform: string | null }[],
  title: string,
  body: string,
  data: Record<string, string>,
): Promise<void> {
  await Promise.all(devices.map((d) => sendExpoPush(d.token, title, body, data, 'message')));
}

/** Chat-message push to a pet owner across all their devices (platform-aware). */
export async function notifyMessageUser(
  userId: string,
  title: string,
  body: string,
  data: Record<string, string>,
): Promise<void> {
  if (skip) return;
  try {
    const devices = await prisma.pushToken.findMany({
      where: { userId },
      select: { token: true, platform: true },
    });
    await sendChatPushes(devices, title, body, data);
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
): Promise<void> {
  if (skip) return;
  try {
    const bu = await prisma.businessUser.findUnique({
      where: { clinicId },
      select: { pushToken: true, pushPlatform: true },
    });
    if (bu?.pushToken) {
      await sendChatPushes([{ token: bu.pushToken, platform: bu.pushPlatform }], title, body, data);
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
  if (skip) return;
  try {
    const businessUser = await prisma.businessUser.findUnique({
      where:  { clinicId },
      select: { pushToken: true },
    });
    if (businessUser?.pushToken) {
      await sendExpoPush(businessUser.pushToken, title, body, data, categoryId);
    }
  } catch (err) {
    console.error('[notify] notifyClinic failed:', err);
  }
}
