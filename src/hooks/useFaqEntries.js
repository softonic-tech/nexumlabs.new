import { useEffect, useState } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import { fetchFaqByScope, fetchProductFaqs } from '../lib/storefront-api'

export function useFaqByScope(scope) {
  const { locale } = useLocale()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(Boolean(scope))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!scope) {
      setItems([])
      setLoading(false)
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError('')

    fetchFaqByScope(scope, locale)
      .then((rows) => {
        if (!cancelled) setItems(rows)
      })
      .catch((err) => {
        if (!cancelled) {
          setItems([])
          setError(err instanceof Error ? err.message : String(err))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [scope, locale])

  return { items, loading, error }
}

export function useProductFaqs(productSlug) {
  const { locale } = useLocale()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(Boolean(productSlug))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!productSlug) {
      setItems([])
      setLoading(false)
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError('')

    fetchProductFaqs(productSlug, locale)
      .then((rows) => {
        if (!cancelled) setItems(rows)
      })
      .catch((err) => {
        if (!cancelled) {
          setItems([])
          setError(err instanceof Error ? err.message : String(err))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [productSlug, locale])

  return { items, loading, error }
}