import webpush from 'web-push';
import { env } from '@/config/env';
import { prisma } from '@/prisma/client';

/**
 * Web Push (VAPID) to every registered admin browser/device. Fire-and-forget:
 * a dead subscription (410/404) is pruned, any other failure is swallowed so
 * app flows are never blocked by admin notifications.
 */
export const isAdminPushConfigured = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);

if (isAdminPushConfigured) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);
}

export interface AdminPushPayload {
  title: string;
  body: string;
  /** Admin-panel path to open on tap, e.g. '/reports'. */
  url?: string;
  tag?: string;
}

export async function notifyAdmins(payload: AdminPushPayload): Promise<void> {
  if (!isAdminPushConfigured || env.NODE_ENV === 'test') return;
  try {
    const subs = await prisma.adminPushSub.findMany();
    const body = JSON.stringify(payload);
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            body,
          );
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await prisma.adminPushSub.delete({ where: { id: sub.id } }).catch(() => undefined);
          }
        }
      }),
    );
  } catch (err) {
    console.error('[admin-push] failed:', err);
  }
}
