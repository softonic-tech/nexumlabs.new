import { DEFAULT_LOCALE } from '../i18n/locales'

const FAQ_LOCALES = new Set(['en', 'es', 'fr', 'nl'])

/**
 * Normalize a UI/content locale to one of the supported FAQ/copy codes.
 * Kept free of Supabase so admin (and other packages) can share it safely.
 * @param {string} [locale]
 */
export function normalizeContentLocale(locale) {
  const raw = String(locale || DEFAULT_LOCALE)
    .trim()
    .toLowerCase()
  return FAQ_LOCALES.has(raw) ? raw : DEFAULT_LOCALE
}
