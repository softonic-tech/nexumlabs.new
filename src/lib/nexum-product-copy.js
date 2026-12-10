import { normalizeContentLocale } from './content-data.js'
import { nexumCertificatesFetchOrigin } from './nexum-certificates.js'

function isRecord(value) {
  return value !== null && typeof value === 'object'
}

function pickProductTranslation(product, locale) {
  if (!isRecord(product)) return null
  const loc = normalizeContentLocale(locale)
  const rows = Array.isArray(product.translations) ? product.translations : []
  const find = (code) =>
    rows.find((row) => isRecord(row) && row.locale === code && typeof row.description === 'string')
  return find(loc) || find('fr') || find('en') || rows.find((row) => isRecord(row)) || null
}

/** Localized PDP HTML from Nexum catalogue API (same source as nexumlabs.eu). */
export async function fetchProductDescriptionFromNexum(productSlug, locale) {
  const slug = String(productSlug || '').trim()
  if (!slug || import.meta.env.VITE_DISABLE_NEXUM_PRODUCT_COPY === 'true') return ''

  const apiOrigin = nexumCertificatesFetchOrigin()
  const loc = normalizeContentLocale(locale)
  const url = `${apiOrigin}/v1/products/${encodeURIComponent(slug)}?locale=${encodeURIComponent(loc)}`

  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!res.ok) return ''
    const body = await res.json()
    const tr = pickProductTranslation(body, loc)
    const html = tr?.description
    return typeof html === 'string' ? html.trim() : ''
  } catch {
    return ''
  }
}