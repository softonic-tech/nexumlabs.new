import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, isLocale } from './locales'
import { localeFromPathname } from './locale-path'
import { MESSAGES } from './messages'

const LocaleContext = createContext(null)

function readInitialLocale() {
  if (typeof window === 'undefined') return DEFAULT_LOCALE
  const fromPath = localeFromPathname(window.location.pathname)
  if (fromPath) return fromPath
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY)
  if (isLocale(stored)) return stored
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (isLocale(fromUrl)) return fromUrl
  return DEFAULT_LOCALE
}

function getByPath(obj, path) {
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj)
}

function format(template, vars) {
  if (typeof template !== 'string') return ''
  return template.replace(/\{(\w+)\}/g, (_, key) => (vars?.[key] !== undefined ? String(vars[key]) : `{${key}}`))
}

export function LocaleProvider({ children }) {
  const [locale, setLocaleState] = useState(readInitialLocale)

  const setLocale = useCallback((next) => {
    if (!isLocale(next)) return
    setLocaleState(next)
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    document.documentElement.lang = next
  }, [])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const messages = MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE]

  const t = useCallback(
    (key, vars) => {
      const value = getByPath(messages, key) ?? getByPath(MESSAGES[DEFAULT_LOCALE], key)
      if (value === undefined) return key
      if (typeof value === 'string') return format(value, vars)
      return value
    },
    [messages],
  )

  const value = useMemo(() => ({ locale, setLocale, t, messages }), [locale, setLocale, t, messages])

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider')
  return ctx
}

export function useT() {
  return useLocale().t
}