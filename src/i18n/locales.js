export const LOCALES = ['en', 'es', 'fr', 'nl']
export const DEFAULT_LOCALE = 'en'
export const LOCALE_STORAGE_KEY = 'nexum_locale'

/** Region prefix + flag for the language switcher (ISO-style codes, e.g. ES). */
export const LOCALE_DISPLAY = {
  en: { code: 'EN', flag: '🇬🇧' },
  es: { code: 'ES', flag: '🇪🇸' },
  fr: { code: 'FR', flag: '🇫🇷' },
  nl: { code: 'NL', flag: '🇳🇱' },
}

export function getLocaleDisplay(locale) {
  return LOCALE_DISPLAY[locale] || { code: String(locale || 'EN').toUpperCase(), flag: '🌐' }
}

export function isLocale(value) {
  return typeof value === 'string' && LOCALES.includes(value)
}