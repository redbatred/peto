/**
 * The app's current language code, mirrored here as a plain string so low-level
 * modules (the API client) can read it WITHOUT importing the i18n stack, which
 * pulls React and would couple them to it. The i18n layer pushes updates via
 * `setRequestLocale` on init and on every `languageChanged` event. Used to set
 * the `Accept-Language` header so the backend can localize transactional emails.
 */
let current = 'en';

export function setRequestLocale(code: string): void {
  if (code) current = code;
}

export function getRequestLocale(): string {
  return current;
}
