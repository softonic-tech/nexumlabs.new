import { productImageUrl } from './product-images'

/** True when a variant has a non-empty stored image that resolves to a loadable URL. */
export function hasResolvableProductImage(img) {
  const raw = String(img || '').trim()
  if (!raw) return false
  if (/^https?:\/\//i.test(raw) || raw.startsWith('/') || raw.startsWith('blob:')) return true
  return Boolean(productImageUrl(raw))
}