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
