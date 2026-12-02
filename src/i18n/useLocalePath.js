import { useCallback } from 'react'
import { localePath } from './locale-path'
import { useLocale } from './LocaleContext'

export function useLocalePath() {
  const { locale } = useLocale()
  return useCallback((path) => localePath(path, locale), [locale])
}