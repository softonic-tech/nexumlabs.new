import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  fetchReviewDisplayCountOverrides,
  fetchReviewSummaries,
  publicReviewSummary,
} from '../lib/reviews'
import { applyReviewDisplayBoost } from '../lib/review-display-boost'
import { isSupabaseConfigured } from '../lib/supabase'
import { REVIEW_LOAD_TEST_COUNT, loadTestSummary } from '../lib/review-load-test'

const ReviewsContext = createContext(null)

export function ReviewsProvider({ children }) {
  const [summaries, setSummaries] = useState({})
  const [displayCountOverrides, setDisplayCountOverrides] = useState({})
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
      const [next, overrides] = await Promise.all([
        fetchReviewSummaries(),
        fetchReviewDisplayCountOverrides(),
      ])
      setSummaries(next)
      setDisplayCountOverrides(overrides)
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
      return applyReviewDisplayBoost(productId, hit, displayCountOverrides)
    },
    [summaries, displayCountOverrides],
  )

  const value = useMemo(
    () => ({
      summaries,
      loading,
      error,
      configured: isSupabaseConfigured,
      reload,
      getSummary,
      displayCountOverrides,
    }),
    [summaries, loading, error, reload, getSummary, displayCountOverrides],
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