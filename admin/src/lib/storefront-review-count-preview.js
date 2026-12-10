/** Keep in sync with src/lib/review-display-boost.js defaults (preview for admin UI). */

const MIN = 1000
const SPREAD = 499

function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** @param {string} productId @param {number} realCount */
export function previewAutoStorefrontCount(productId, realCount) {
  const actual = Math.max(0, Math.floor(Number(realCount) || 0))
  if (!actual || !productId) return null
  const bump = SPREAD > 0 ? hash(productId) % (SPREAD + 1) : 0
  return Math.max(actual, MIN + bump)
}

/** @param {string} draft @param {number | null | undefined} stored @param {number} real */
export function previewShownCount(productId, draft, stored, real) {
  const actual = Math.max(0, Math.floor(Number(real) || 0))
  if (!actual) return null
  const trimmed = String(draft ?? '').trim()
  if (trimmed !== '') {
    const n = Math.floor(Number(trimmed))
    if (Number.isFinite(n) && n > 0) return Math.max(actual, n)
  }
  if (stored != null && Number(stored) > 0) {
    return Math.max(actual, Math.floor(Number(stored)))
  }
  return previewAutoStorefrontCount(productId, actual)
}