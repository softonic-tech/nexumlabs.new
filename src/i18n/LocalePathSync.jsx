import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { DEFAULT_LOCALE, isLocale } from './locales'
import { localeFromPathname, localePath, stripLocalePrefix } from './locale-path'
import { useLocale } from './LocaleContext'

/** Keep React locale state aligned with `/:locale/...` in the URL. */
export function LocalePathSync() {
  const { pathname } = useLocation()
  const { locale, setLocale } = useLocale()

  useEffect(() => {
    const fromPath = localeFromPathname(pathname) || DEFAULT_LOCALE
    if (fromPath !== locale) setLocale(fromPath)
  }, [pathname, locale, setLocale])

  return null
}

/** Canonical share URLs: `?lang=fr` → `/fr/...` (replace, strip `lang`). */
export function LangQueryRedirect() {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const lang = params.get('lang')
    if (!isLocale(lang)) return

    const stripped = stripLocalePrefix(location.pathname)
    const already = localeFromPathname(location.pathname)
    if (already === lang && !params.has('lang')) return

    params.delete('lang')
    const search = params.toString()
    navigate(
      {
        pathname: localePath(stripped, lang),
        search: search ? `?${search}` : '',
        hash: location.hash,
      },
      { replace: true },
    )
  }, [location.pathname, location.search, location.hash, navigate])

  return null
}