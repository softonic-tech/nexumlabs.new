import { useEffect, useState } from 'react'
import { fetchPublishedCertificates } from '../lib/coa'
export function usePublishedCertificates() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchPublishedCertificates()
      .then((rows) => {
        if (!cancelled) {
          setItems(rows)
          setError('')
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setItems([])
          setError(err instanceof Error ? err.message : String(err))
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { items, loading, error }
}