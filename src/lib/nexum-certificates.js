/** Optional read-only COA list from Nexum API when Supabase has no `coa_url` rows yet. */
export function nexumApiOrigin() {
  const raw = import.meta.env.VITE_NEXUM_API_URL
  if (typeof raw !== 'string' || !raw.trim()) return ''
  return raw.trim().replace(/\/$/, '')
}

/** JSON list fetch: same-origin `/api/nexum` in the browser (Vite/Vercel proxy). */
export function nexumCertificatesFetchOrigin() {
  if (typeof window !== 'undefined') return '/api/nexum'
  return nexumApiOrigin() || 'https://api.nexumlabs.eu'
}

/** Public API host for COA PDF + preview images (matches nexumlabs.eu links). */
export function nexumCertificateMediaOrigin() {
  const configured = nexumApiOrigin()
  if (configured) return configured
  return 'https://api.nexumlabs.eu'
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

function mapNexumCertificate(item) {
  if (!isRecord(item) || typeof item.id !== 'string' || !item.id) return null
  const sample = typeof item.sample === 'string' ? item.sample : ''
  if (!sample) return null

  const product = isRecord(item.product) ? item.product : null
  const productSlug = product && typeof product.slug === 'string' ? product.slug : ''
  const productName = productNameFromNexum(product) || sample
  const mediaOrigin = nexumCertificateMediaOrigin()
  const idEnc = encodeURIComponent(item.id)
  const fileUrl = `${mediaOrigin}/v1/certificates/${idEnc}/file`
  const previewUrl = `${mediaOrigin}/v1/certificates/${idEnc}/preview`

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
    previewUrl,
  }
}

function nexumCertificatesDisabled() {
  const flag = import.meta.env.VITE_DISABLE_NEXUM_CERTIFICATES
  return flag === 'true' || flag === '1'
}

export async function fetchNexumPublishedCertificates(options = {}) {
  if (nexumCertificatesDisabled()) return []

  const apiOrigin = nexumCertificatesFetchOrigin()
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 6000
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${apiOrigin}/v1/certificates`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) {
      console.warn(`Nexum certificates → ${res.status}`)
      return []
    }
    const body = await res.json()
    const items = isRecord(body) && Array.isArray(body.items) ? body.items : []
    return items.map((item) => mapNexumCertificate(item)).filter((row) => row !== null)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (err instanceof Error && err.name === 'AbortError') {
      console.warn(`Nexum certificates timed out after ${timeoutMs}ms`)
    } else {
      console.warn('Nexum certificates fetch failed:', message)
    }
    return []
  } finally {
    clearTimeout(timer)
  }
}