/**
 * Storefront-only inflated review counts (marketing). Does not write to Supabase or
 * generate fake review rows — only the displayed total changes.
 *
 * VITE_REVIEW_DISPLAY_BOOST=0  → off
 * VITE_REVIEW_DISPLAY_BOOST=1  → on (also on in production builds by default)
 * VITE_REVIEW_DISPLAY_BOOST_MIN=1000
 * VITE_REVIEW_DISPLAY_BOOST_SPREAD=499  → each product gets min…min+spread
 */

function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function isReviewDisplayBoostEnabled() {
  const flag = import.meta.env.VITE_REVIEW_DISPLAY_BOOST
  if (flag === '0' || flag === 'false') return false
  if (flag === '1' || flag === 'true') return true
  return Boolean(import.meta.env.PROD)
}

function boostMin() {
  const n = Number(import.meta.env.VITE_REVIEW_DISPLAY_BOOST_MIN)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1000
}

function boostSpread() {
  const n = Number(import.meta.env.VITE_REVIEW_DISPLAY_BOOST_SPREAD)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 499
}

/** @param {string} productId @param {number} actualCount */
export function autoDisplayReviewCount(productId, actualCount) {
  const actual = Math.max(0, Math.floor(Number(actualCount) || 0))
  if (!actual || !productId || !isReviewDisplayBoostEnabled()) return actual
  const min = boostMin()
  if (min <= 0) return actual
  const spread = boostSpread()
  const bump = spread > 0 ? hash(productId) % (spread + 1) : 0
  return Math.max(actual, min + bump)
}

/**
 * @param {string} productId
 * @param {number} actualCount
 * @param {Record<string, number | null | undefined>} [overrides]
 */
export function displayReviewCount(productId, actualCount, overrides = {}) {
  const actual = Math.max(0, Math.floor(Number(actualCount) || 0))
  if (!actual || !productId) return actual
  const override = overrides[productId]
  if (override != null && Number.isFinite(Number(override))) {
    const n = Math.floor(Number(override))
    if (n > 0) return Math.max(actual, n)
  }
  return autoDisplayReviewCount(productId, actual)
}

/**
 * @param {string} productId
 * @param {{ count: number, avg: number } | null | undefined} summary
 * @param {Record<string, number | null | undefined>} [overrides]
 */
export function applyReviewDisplayBoost(productId, summary, overrides = {}) {
  if (!summary?.count) return summary ?? null
  const count = displayReviewCount(productId, summary.count, overrides)
  if (count === summary.count) return summary
  return { ...summary, count }
}