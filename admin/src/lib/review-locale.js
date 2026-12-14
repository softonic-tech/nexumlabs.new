/** Admin-local copy — avoid importing storefront `src/` (pulls Supabase into the wrong package). */

const DEFAULT_LOCALE = 'fr'
const LOCALES = ['en', 'es', 'fr', 'nl']
const FAQ_LOCALES = new Set(LOCALES)

function normalizeContentLocale(locale) {
  const raw = String(locale || DEFAULT_LOCALE)
    .trim()
    .toLowerCase()
  return FAQ_LOCALES.has(raw) ? raw : DEFAULT_LOCALE
}

/**
 * @param {{ body?: string, body_i18n?: Record<string, string> | null }} row
 * @param {string} [locale]
 */
export function reviewBodyForLocale(row, locale) {
  const loc = normalizeContentLocale(locale)
  const map = row?.body_i18n && typeof row.body_i18n === 'object' ? row.body_i18n : {}
  const order = [...new Set([loc, DEFAULT_LOCALE, ...LOCALES])]
  for (const code of order) {
    const text = map[code]
    if (typeof text === 'string' && text.trim()) return text.trim()
  }
  const legacy = row?.body
  return typeof legacy === 'string' ? legacy.trim() : ''
}
