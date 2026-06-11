import webpush from 'web-push';
import { env } from '@/config/env';
import { prisma } from '@/prisma/client';
import { emitToAdmins } from '@/realtime/io';
import { RT } from '@/realtime/events';

/**
 * Web Push (VAPID) to every registered admin browser/device. Fire-and-forget:
 * a dead subscription (410/404) is pruned, any other failure is swallowed so
 * app flows are never blocked by admin notifications.
 */
export const isAdminPushConfigured = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);

if (isAdminPushConfigured) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);
}

/** Which dashboard section an event belongs to (drives live refetch + badges). */
export type AdminEventType = 'user' | 'business' | 'booking' | 'report' | 'waitlist';

export interface AdminPushPayload {
  title: string;
  body: string;
  /** What kind of activity this is, so the panel can refetch + badge it. */
  type: AdminEventType;
  /** Admin-panel path to open on tap, e.g. '/reports'. */
  url?: string;
  tag?: string;
}

export async function notifyAdmins(payload: AdminPushPayload): Promise<void> {
  // Live, in-panel update for any admin with the dashboard open (works even
  // without push permission). Safe no-op when the socket server isn't running.
  emitToAdmins(RT.adminEvent, payload);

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
