import { DEFAULT_LOCALE, isLocale } from './locales'

/** First path segment when it is a locale code (e.g. `/fr/shop` → `fr`). */
export function localeFromPathname(pathname = '') {
  const segment = String(pathname || '')
    .split('/')
    .filter(Boolean)[0]
  return segment && isLocale(segment) ? segment : null
}

export function stripLocalePrefix(pathname = '') {
  const parts = String(pathname || '')
    .split('/')
    .filter(Boolean)
  if (parts.length && isLocale(parts[0])) {
    const rest = parts.slice(1).join('/')
    return rest ? `/${rest}` : '/'
  }
  return pathname || '/'
}

/** Prefix paths for shareable locale URLs. Default locale (FR) stays unprefixed; `/en`, `/es`, `/nl` are prefixed. */
export function localePath(path, locale) {
  const loc = isLocale(locale) ? locale : DEFAULT_LOCALE
  const raw = String(path || '/').trim()
  const [pathPart, hashPart] = raw.split('#')
  const hash = hashPart ? `#${hashPart}` : ''
  let pathname = pathPart.startsWith('/') ? pathPart : `/${pathPart}`
  if (pathname !== '/' && pathname.endsWith('/')) pathname = pathname.replace(/\/+$/, '')

  const base = stripLocalePrefix(pathname)

  if (loc === DEFAULT_LOCALE) {
    return `${base}${hash}` || '/'
  }
  if (base === '/') return `/${loc}${hash}`
  return `/${loc}${base}${hash}`
}

export function pathsMatch(a, b) {
  return stripLocalePrefix(a) === stripLocalePrefix(b)
}