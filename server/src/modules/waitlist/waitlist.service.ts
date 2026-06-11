import { prisma } from '@/prisma/client';
import { notifyAdmins } from '@/modules/admin/admin.push';

/**
 * Parse the interesting bits out of a browser User-Agent without a dependency:
 * the OS family and, on Android, the device model (the UA carries it verbatim,
 * e.g. "(Linux; Android 14; SM-G991B)"). Apple UAs never expose the model.
 */
export function parseUserAgent(ua: string | undefined): { os: string | null; model: string | null } {
  if (!ua) return { os: null, model: null };
  if (/iphone/i.test(ua)) return { os: 'iOS', model: 'iPhone' };
  if (/ipad/i.test(ua)) return { os: 'iOS', model: 'iPad' };
  if (/android/i.test(ua)) {
    // "...; <model> Build/..." or "...; <model>) AppleWebKit..."
    const m = ua.match(/Android [\d.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
    const model = m?.[1]?.trim();
    return { os: 'Android', model: model && !/^[a-z]{2}-[a-z]{2}$/i.test(model) ? model : null };
  }
  if (/windows/i.test(ua)) return { os: 'Windows', model: null };
  if (/macintosh|mac os x/i.test(ua)) return { os: 'macOS', model: null };
  if (/linux/i.test(ua)) return { os: 'Linux', model: null };
  return { os: null, model: null };
}

const PRIVATE_IP = /^(::1|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|fc|fd)/;

/**
 * Resolve city/country for an IP via ipapi.co (free tier, HTTPS, no key;
 * ipwho.is blocks Node's fetch on its free plan). Returns nulls for
 * private/local addresses or on any failure - geo is best-effort.
 */
export async function geolocate(ip: string | undefined): Promise<{ city: string | null; country: string | null }> {
  if (!ip || PRIVATE_IP.test(ip)) return { city: null, country: null };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'peto-server/1.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return { city: null, country: null };
    const data = (await res.json()) as { error?: boolean; city?: string; country_name?: string };
    if (data.error) return { city: null, country: null };
    return { city: data.city ?? null, country: data.country_name ?? null };
  } catch {
    return { city: null, country: null };
  }
}

export interface JoinInput {
  email?: string;
  phone?: string;
  kind: 'consumer' | 'business';
  businessName?: string;
  locale: string;
}

export const waitlistService = {
  /** Idempotent join: re-submitting a known email/phone says "already joined". */
  async join(input: JoinInput, meta: { ip?: string; userAgent?: string }) {
    const existing = await prisma.waitlistEntry.findFirst({
      where: {
        OR: [
          ...(input.email ? [{ email: input.email }] : []),
          ...(input.phone ? [{ phone: input.phone }] : []),
        ],
      },
    });
    if (existing) return { entry: existing, alreadyJoined: true };

    const { os, model } = parseUserAgent(meta.userAgent);
    const entry = await prisma.waitlistEntry.create({
      data: {
        email: input.email ?? null,
        phone: input.phone ?? null,
        kind: input.kind,
        businessName: input.businessName ?? null,
        locale: input.locale,
        ip: meta.ip ?? null,
        deviceOs: os,
        deviceModel: model,
        userAgent: meta.userAgent?.slice(0, 500) ?? null,
      },
    });

    // Geo lookup + admin notification run after the response; the panel's live
    // event fires once the city is known so the toast already carries it.
    void (async () => {
      const geo = await geolocate(meta.ip);
      const updated = geo.city || geo.country
        ? await prisma.waitlistEntry
            .update({ where: { id: entry.id }, data: { city: geo.city, country: geo.country } })
            .catch(() => entry)
        : entry;
      const who = updated.businessName || updated.email || updated.phone || 'Someone';
      const where = [updated.city, updated.country].filter(Boolean).join(', ');
      void notifyAdmins({
        title: updated.kind === 'business' ? 'Business joined the waitlist' : 'New waitlist signup',
        body: `${who}${where ? ` · ${where}` : ''}${updated.deviceOs ? ` · ${updated.deviceOs}` : ''}`,
        type: 'waitlist',
        url: '/waitlist',
        tag: 'waitlist',
      });
    })();

    return { entry, alreadyJoined: false };
  },

  async list(page: number, pageSize: number, search?: string, kind?: string) {
    const where = {
      ...(kind && kind !== 'all' ? { kind } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' as const } },
              { phone: { contains: search } },
              { businessName: { contains: search, mode: 'insensitive' as const } },
              { city: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [total, entries] = await Promise.all([
      prisma.waitlistEntry.count({ where }),
      prisma.waitlistEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { total, page, pageSize, entries };
  },
};
