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

/** Coerce any locale-ish string (header tag, stored value) to a supported one. */
export function normalizeLocale(input?: string | null): SupportedLocale {
  if (!input) return 'en';
  // "sq-AL,en;q=0.8" -> "sq"
  const primary = input.split(',')[0].split(';')[0].trim().toLowerCase().split('-')[0];
  return SET.has(primary) ? (primary as SupportedLocale) : 'en';
}

/**
 * The user's current app language, taken from the `Accept-Language` header the
 * app sends on every request. Works for logged-out flows (forgot-password) too,
 * because the app is still running in the chosen language when it calls us.
 */
export function localeFromRequest(req: Request): SupportedLocale {
  const h = req.headers['accept-language'];
  return normalizeLocale(Array.isArray(h) ? h[0] : h);
}
