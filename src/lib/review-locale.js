import { DEFAULT_LOCALE } from '../i18n/locales'
import { normalizeContentLocale } from './content-locale'

const LOCALES = ['en', 'es', 'fr', 'nl']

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

/**
 * @param {Record<string, string>} map
 * @param {string} locale
 * @param {string} text
 */
export function withReviewBodyLocale(map, locale, text) {
  const loc = normalizeContentLocale(locale)
  const next = { ...(map && typeof map === 'object' ? map : {}) }
  const trimmed = String(text || '').trim()
  if (trimmed) next[loc] = trimmed
  else delete next[loc]
  return next
}