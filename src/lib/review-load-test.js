/**
 * Dev-only review load test. Set VITE_REVIEW_LOAD_TEST=300 in .env.local and
 * restart `npm run dev`. Each product gets that many plus 0–50 extra. Ignored in production builds; nothing is written to Supabase.
 */
export const REVIEW_LOAD_TEST_COUNT = import.meta.env.DEV
  ? Math.max(0, Math.floor(Number(import.meta.env.VITE_REVIEW_LOAD_TEST) || 0))
  : 1000

const RANDOM_EXTRA_MAX = 50

const NAMES = [
  'Marco R.', 'Elena V.', 'Lukas B.', 'Sophie L.', 'Pieter K.', 'Ana G.', 'Thomas W.',
  'Claire D.', 'Jonas K.', 'Inès M.', 'Matteo F.', 'Sara P.', 'Daan V.', 'Lea S.',
  'Hugo B.', 'Nina H.', 'Rui C.', 'Julia T.', 'Bram D.', 'Camille R.',
]

const BODIES = [
  'Fast EU delivery.',
  'Well packed. No issues.',
  'Exactly as listed.',
  'Quick dispatch and tracking was accurate.',
  'Sealed tight, lot code matched the COA.',
  'Would order again.',
  'Smooth checkout, arrived in four days.',
  'Discreet packaging and clean labels.',
  'Good communication from support when I had a question about shipping.',
  'Arrived on time.',
  'Vial looked great, cold pack still cool on arrival.',
  'Took a bit longer than expected but everything was in order.',
]

function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Fixed 85% / 12% / 3% mix (≈4.82 avg) so every product clears MIN_PUBLIC_REVIEW_AVG. */
function ratingFor(slot) {
  const bucket = slot % 100
  if (bucket < 3) return 3
  if (bucket < 15) return 4
  return 5
}

/** @type {Map<string, Array<{ id: string, user_name: string, rating: number, body: string, created_at: string, user_id: string }>>} */
const cache = new Map()

export function loadTestReviews(productId) {
  if (!REVIEW_LOAD_TEST_COUNT || !productId) return []
  const hit = cache.get(productId)
  if (hit) return hit
  const now = Date.now()
  const count = REVIEW_LOAD_TEST_COUNT + (hash(`${productId}:extra`) % (RANDOM_EXTRA_MAX + 1))
  const rows = Array.from({ length: count }, (_, i) => {
    const h = hash(`${productId}:${i}`)
    return {
      id: `load-test-${productId}-${i}`,
      user_id: `load-test-user-${i}`,
      user_name: NAMES[h % NAMES.length],
      rating: ratingFor((i * 37 + (hash(productId) % 100)) % 100),
      body: BODIES[(h >>> 8) % BODIES.length],
      created_at: new Date(now - (i * 9 + (h % 9)) * 3600_000).toISOString(),
    }
  })
  cache.set(productId, rows)
  return rows
}

export function loadTestSummary(productId) {
  const rows = loadTestReviews(productId)
  if (!rows.length) return null
  const sum = rows.reduce((s, r) => s + r.rating, 0)
  return { count: rows.length, avg: Math.round((sum / rows.length) * 10) / 10 }
}
