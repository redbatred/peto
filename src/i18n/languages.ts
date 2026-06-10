export type LanguageCode =
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'sq'
  | 'tr'
  | 'pl'
  | 'hr'
  | 'el'
  | 'mk'
  | 'cnr';

export interface LanguageMeta {
  code: LanguageCode;
  /** Name shown in the language's own script. */
  nativeLabel: string;
  /** English name. */
  englishLabel: string;
  flag: string;
}

/** Supported languages, in display order (English first, then the rest). */
export const LANGUAGES: LanguageMeta[] = [
  { code: 'en',  nativeLabel: 'English',     englishLabel: 'English',     flag: '🇬🇧' },
  { code: 'es',  nativeLabel: 'Español',     englishLabel: 'Spanish',     flag: '🇪🇸' },
  { code: 'fr',  nativeLabel: 'Français',    englishLabel: 'French',      flag: '🇫🇷' },
  { code: 'de',  nativeLabel: 'Deutsch',     englishLabel: 'German',      flag: '🇩🇪' },
  { code: 'sq',  nativeLabel: 'Shqip',       englishLabel: 'Albanian',    flag: '🇦🇱' },
  { code: 'it',  nativeLabel: 'Italiano',    englishLabel: 'Italian',     flag: '🇮🇹' },
  { code: 'tr',  nativeLabel: 'Türkçe',      englishLabel: 'Turkish',     flag: '🇹🇷' },
  { code: 'pl',  nativeLabel: 'Polski',      englishLabel: 'Polish',      flag: '🇵🇱' },
  { code: 'hr',  nativeLabel: 'Hrvatski',    englishLabel: 'Croatian',    flag: '🇭🇷' },
  { code: 'el',  nativeLabel: 'Ελληνικά',    englishLabel: 'Greek',       flag: '🇬🇷' },
  { code: 'mk',  nativeLabel: 'Македонски',  englishLabel: 'Macedonian',  flag: '🇲🇰' },
  { code: 'cnr', nativeLabel: 'Crnogorski',  englishLabel: 'Montenegrin', flag: '🇲🇪' },
];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

export function languageMeta(code: string | null | undefined): LanguageMeta {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}
