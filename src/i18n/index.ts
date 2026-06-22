import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import sq from './locales/sq.json';
import it from './locales/it.json';
import tr from './locales/tr.json';
import pl from './locales/pl.json';
import hr from './locales/hr.json';
import el from './locales/el.json';
import mk from './locales/mk.json';
import cnr from './locales/cnr.json';
import { LANGUAGE_CODES, type LanguageCode } from './languages';
import { setRequestLocale } from '@/lib/localeRef';

export const resources = {
  en:  { translation: en },
  es:  { translation: es },
  fr:  { translation: fr },
  de:  { translation: de },
  sq:  { translation: sq },
  it:  { translation: it },
  tr:  { translation: tr },
  pl:  { translation: pl },
  hr:  { translation: hr },
  el:  { translation: el },
  mk:  { translation: mk },
  cnr: { translation: cnr },
} as const;

/**
 * Best-effort device-language detection without a native module (keeps the app
 * OTA-updatable). Uses the Hermes `Intl` locale; falls back to English.
 */
function detectDeviceLanguage(): LanguageCode {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale; // e.g. "it-IT"
    const lang = locale.split('-')[0].toLowerCase();
    if ((LANGUAGE_CODES as string[]).includes(lang)) return lang as LanguageCode;
  } catch {
    /* Intl unavailable - fall through to English */
  }
  return 'en';
}

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: detectDeviceLanguage(),
    fallbackLng: 'en',
    // Use the built-in v3 plural resolver so we never depend on Intl.PluralRules.
    compatibilityJSON: 'v3',
    interpolation: { escapeValue: false }, // React already escapes
    returnNull: false,
  });
}

// Mirror the active language into the API client's locale ref so every request
// carries an `Accept-Language` header (lets the backend localize emails). Covers
// the initial language plus every later change (manual pick or rehydration).
setRequestLocale(i18n.language);
i18n.on('languageChanged', (lng) => setRequestLocale(lng));

export default i18n;
