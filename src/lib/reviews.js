import { isSupabaseConfigured, supabase, supabasePublic } from './supabase'
import { REVIEW_LOAD_TEST_COUNT, loadTestReviews } from './review-load-test'

/** Only show catalogue / header ratings when average is above this (e.g. 4.7). */
export const MIN_PUBLIC_REVIEW_AVG = 4.7

/**
 * @typedef {{ count: number, avg: number }} ReviewSummary
 */

/** @param {ReviewSummary | null | undefined} hit */
export function publicReviewSummary(hit) {
  if (!hit?.count || hit.avg <= MIN_PUBLIC_REVIEW_AVG) return null
  return hit
}

/** @returns {Promise<Record<string, ReviewSummary>>} */
export async function fetchReviewSummaries() {
  if (!isSupabaseConfigured || !supabasePublic) return {}

  const { data, error } = await supabasePublic
    .from('reviews')
    .select('product_id, rating')

  if (error || !data?.length) return {}

  /** @type {Record<string, { sum: number, count: number }>} */
  const acc = {}
  for (const row of data) {
    const id = row.product_id
    if (!id) continue
    if (!acc[id]) acc[id] = { sum: 0, count: 0 }
    acc[id].sum += Number(row.rating) || 0
    acc[id].count += 1
  }

  /** @type {Record<string, ReviewSummary>} */
  const out = {}
  for (const [id, { sum, count }] of Object.entries(acc)) {
    out[id] = { count, avg: Math.round((sum / count) * 10) / 10 }
  }
  return out
}

/** @returns {Promise<Record<string, number>>} */
export async function fetchReviewDisplayCountOverrides() {
  if (!isSupabaseConfigured || !supabasePublic) return {}

  const { data, error } = await supabasePublic
    .from('products')
    .select('id, display_review_count')
    .not('display_review_count', 'is', null)

  if (error || !data?.length) return {}

  /** @type {Record<string, number>} */
  const out = {}
  for (const row of data) {
    const n = Math.floor(Number(row.display_review_count))
    if (row.id && Number.isFinite(n) && n > 0) out[row.id] = n
  }
  return out
}

/** @returns {Promise<Array<{ id: string, user_name: string, rating: number, body: string, created_at: string, user_id: string }>>} */
export async function fetchProductReviews(productId) {
  if (REVIEW_LOAD_TEST_COUNT && productId) {
    await new Promise((resolve) => setTimeout(resolve, 350))
    return loadTestReviews(productId)
  }
  if (!productId || !isSupabaseConfigured || !supabasePublic) return []

  const { data, error } = await supabasePublic
    .from('reviews')
    .select('id, user_name, rating, body, created_at, user_id')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })

  if (error || !data) return []
  return data
}

/**
 * @param {{ productId: string, userId: string, userName: string, rating: number, body: string }} input
 */
export async function upsertProductReview({ productId, userId, userName, rating, body }) {
  if (!supabase) {
    return { ok: false, error: 'Reviews are not configured.' }
  }

  const payload = {
    product_id: productId,
    user_id: userId,
    user_name: (userName || '').trim() || 'Customer',
    rating: Math.min(5, Math.max(1, Math.round(Number(rating)))),
    body: String(body || '').trim(),
  }

  const { error } = await supabase.from('reviews').upsert(payload, {
    onConflict: 'product_id,user_id',
  })

  if (error) return { ok: false, error: error.message }
  return { ok: true }
}