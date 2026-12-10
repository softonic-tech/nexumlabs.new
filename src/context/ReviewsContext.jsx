import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { fetchReviewSummaries, publicReviewSummary } from '../lib/reviews'
import { applyReviewDisplayBoost } from '../lib/review-display-boost'
import { isSupabaseConfigured } from '../lib/supabase'
import { REVIEW_LOAD_TEST_COUNT, loadTestSummary } from '../lib/review-load-test'

const ReviewsContext = createContext(null)

export function ReviewsProvider({ children }) {
  const [summaries, setSummaries] = useState({})
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSummaries({})
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const next = await fetchReviewSummaries()
      setSummaries(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setSummaries({})
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const getSummary = useCallback(
    (productId) => {
      if (!productId) return null
      const hit = REVIEW_LOAD_TEST_COUNT
        ? publicReviewSummary(loadTestSummary(productId))
        : publicReviewSummary(summaries[productId])
      return applyReviewDisplayBoost(productId, hit)
    },
    [summaries],
  )

  const value = useMemo(
    () => ({
      summaries,
      loading,
      error,
      configured: isSupabaseConfigured,
      reload,
      getSummary,
    }),
    [summaries, loading, error, reload, getSummary],
  )

  return (
    <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>
  )
}

export function useReviews() {
  const ctx = useContext(ReviewsContext)
  if (!ctx) throw new Error('useReviews must be used within ReviewsProvider')
  return ctx
}