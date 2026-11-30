import { isSupabaseConfigured, supabasePublic } from './supabase'

export const PRODUCT_IMAGE_BUCKET = 'product-images'
export const PRODUCT_IMAGE_FALLBACK = '/hero-banner.jpg'

/**
 * Resolve a variant `img` value (storage path, site path, or absolute URL)
 * to something the browser can load.
 */
export function productImageUrl(img) {
  const raw = String(img || '').trim()
  if (!raw) return ''

  if (/^https?:\/\//i.test(raw) || raw.startsWith('blob:')) return raw
  if (raw.startsWith('/')) return raw
  if (raw.startsWith('assets/') || raw.startsWith('products/')) return `/${raw}`

  if (isSupabaseConfigured && supabasePublic) {
    const { data } = supabasePublic.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(raw)
    if (data?.publicUrl) return data.publicUrl
  }

  // Bare filename fallback used by older static catalogue entries
  if (!raw.includes('/')) return `/assets/products/${raw}`
  return raw
}

export function resolveProductImage(...candidates) {
  for (const candidate of candidates) {
    const url = productImageUrl(candidate)
    if (url) return url
  }
  return PRODUCT_IMAGE_FALLBACK
}
