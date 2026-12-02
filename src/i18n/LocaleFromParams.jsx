import { useLayoutEffect } from 'react'
import { Navigate, Outlet, useParams } from 'react-router-dom'
import { isLocale } from './locales'
import { useLocale } from './LocaleContext'

/** Sets locale from `/:locale/...` and renders nested storefront routes. */
export default function LocaleFromParams() {
  const { locale: localeParam } = useParams()
  const { setLocale } = useLocale()

  useLayoutEffect(() => {
    if (isLocale(localeParam)) setLocale(localeParam)
  }, [localeParam, setLocale])

  if (!isLocale(localeParam)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}