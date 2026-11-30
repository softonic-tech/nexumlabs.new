export const LOCALES = ['en', 'es', 'fr', 'nl']
export const DEFAULT_LOCALE = 'en'
export const LOCALE_STORAGE_KEY = 'nexum_locale'

export function isLocale(value) {
  return typeof value === 'string' && LOCALES.includes(value)
}