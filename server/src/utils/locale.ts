import type { Request } from 'express';
import { z } from 'zod';

/**
 * Locales the app ships translations for (mirrors src/i18n/languages.ts). Email
 * copy is provided for every one of these; anything else falls back to English.
 */
export const SUPPORTED_LOCALES = [
  'en', 'es', 'fr', 'de', 'sq', 'it', 'tr', 'pl', 'hr', 'el', 'mk', 'cnr',
] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

const SET = new Set<string>(SUPPORTED_LOCALES);

/** Reusable zod validator for a supported locale (for request bodies). */
export const localeSchema = z.enum(SUPPORTED_LOCALES as unknown as [SupportedLocale, ...SupportedLocale[]]);

/** Parse a locale-ish string to a supported locale, or undefined if none matches. */
function parseLocale(input?: string | null): SupportedLocale | undefined {
  if (!input) return undefined;
  // "sq-AL,en;q=0.8" -> "sq"
  const primary = input.split(',')[0].split(';')[0].trim().toLowerCase().split('-')[0];
  return SET.has(primary) ? (primary as SupportedLocale) : undefined;
}

/** Coerce any locale-ish string (header tag, stored value) to a supported one. */
export function normalizeLocale(input?: string | null): SupportedLocale {
  return parseLocale(input) ?? 'en';
}

/**
 * The user's current app language from the `Accept-Language` header (the app
 * sends it on every request, even logged-out flows like forgot-password, since
 * it's still running in the chosen language). Returns undefined when the header
 * is absent or unsupported, so callers can fall back to the stored locale rather
 * than wrongly forcing English over a correct stored value.
 */
export function localeFromRequest(req: Request): SupportedLocale | undefined {
  const h = req.headers['accept-language'];
  return parseLocale(Array.isArray(h) ? h[0] : h);
}
