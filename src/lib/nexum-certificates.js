/** Optional read-only COA list from Nexum API when Supabase has no `coa_url` rows yet. */
export function nexumApiOrigin() {
  const raw = import.meta.env.VITE_NEXUM_API_URL
  if (typeof raw !== 'string' || !raw.trim()) return ''
  return raw.trim().replace(/\/$/, '')
}

/** Same-origin proxy (`/api/nexum`) so the browser is not blocked by CORS. */
export function nexumCertificatesFetchOrigin() {
  const configured = nexumApiOrigin()
  if (!configured) return ''
  if (typeof window !== 'undefined') return '/api/nexum'
  return configured
}

function isRecord(value) {
  return value !== null && typeof value === 'object'
}

function productNameFromNexum(product) {
  if (!isRecord(product)) return ''
  const slug = typeof product.slug === 'string' ? product.slug : ''
  const translations = Array.isArray(product.translations) ? product.translations : []
  const en = translations.find(
    (row) => isRecord(row) && row.locale === 'en' && typeof row.name === 'string',
  )
  if (en && typeof en.name === 'string') return en.name
  const first = translations.find((row) => isRecord(row) && typeof row.name === 'string')
  if (first && typeof first.name === 'string') return first.name
  return slug
}

function mapNexumCertificate(item, apiOrigin) {
  if (!isRecord(item) || typeof item.id !== 'string' || !item.id) return null
  const sample = typeof item.sample === 'string' ? item.sample : ''
  if (!sample) return null

  const product = isRecord(item.product) ? item.product : null
  const productSlug = product && typeof product.slug === 'string' ? product.slug : ''
  const productName = productNameFromNexum(product) || sample
  const fileUrl = `${apiOrigin}/v1/certificates/${encodeURIComponent(item.id)}/file`

  const purity =
    typeof item.purityPercent === 'number' && Number.isFinite(item.purityPercent)
      ? item.purityPercent
      : null

  return {
    id: `nexum-${item.id}`,
    source: 'nexum',
    sample,
    lotCode: typeof item.lotCode === 'string' ? item.lotCode : null,
    purityPercent: purity,
    laboratory: typeof item.laboratory === 'string' ? item.laboratory : 'Independent lab',
    verificationKey: typeof item.verificationKey === 'string' ? item.verificationKey : null,
    verificationUrl: typeof item.verificationUrl === 'string' ? item.verificationUrl : null,
    fileType:
      typeof item.fileType === 'string' && item.fileType ? item.fileType : 'application/pdf',
    productSlug,
    productName,
    fileUrl,
    downloadUrl: fileUrl,
    previewUrl: null,
  }
}

export async function fetchNexumPublishedCertificates() {
  const apiOrigin = nexumCertificatesFetchOrigin()
  if (!apiOrigin) return []

  try {
    const res = await fetch(`${apiOrigin}/v1/certificates`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) {
      console.warn(`Nexum certificates → ${res.status}`)
      return []
    }
    const body = await res.json()
    const items = isRecord(body) && Array.isArray(body.items) ? body.items : []
    return items
      .map((item) => mapNexumCertificate(item, apiOrigin))
      .filter((row) => row !== null)
  } catch (err) {
    console.warn('Nexum certificates fetch failed:', err instanceof Error ? err.message : err)
    return []
  }
}