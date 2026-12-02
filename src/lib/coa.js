import { resolveCoaDocumentUrl } from './coa-storage'
import { fetchNexumPublishedCertificates } from './nexum-certificates'
import { isSupabaseConfigured, supabasePublic } from './supabase'

function parsePurityPercent(text) {
  if (text === null || text === undefined) return null
  const m = String(text).match(/(\d+(?:\.\d+)?)/)
  return m ? Number(m[1]) : null
}

function coaPreviewStoragePath(storedCoaUrl) {
  if (!storedCoaUrl || typeof storedCoaUrl !== 'string') return ''
  const trimmed = storedCoaUrl.trim()
  if (!trimmed) return ''
  if (/\/preview\.webp$/i.test(trimmed)) return trimmed
  if (/\/certificate\.pdf$/i.test(trimmed)) {
    return trimmed.replace(/certificate\.pdf$/i, 'preview.webp')
  }
  const base = trimmed.replace(/\/[^/]+$/, '')
  return base ? `${base}/preview.webp` : ''
}

function mapSupabaseProduct(row) {
  const url = resolveCoaDocumentUrl(row.coa_url)
  if (!url) return null
  const previewPath = coaPreviewStoragePath(row.coa_url)
  const previewUrl = previewPath ? resolveCoaDocumentUrl(previewPath) : null
  const laboratory =
    typeof row.coa_laboratory === 'string' && row.coa_laboratory.trim()
      ? row.coa_laboratory.trim()
      : 'Independent lab'
  const verificationKey =
    typeof row.coa_verification_key === 'string' && row.coa_verification_key.trim()
      ? row.coa_verification_key.trim()
      : null
  const verificationUrl =
    typeof row.coa_verification_url === 'string' && row.coa_verification_url.trim()
      ? row.coa_verification_url.trim()
      : null
  return {
    id: `sb-product-${row.id}`,
    source: 'supabase',
    sample: row.name,
    lotCode: row.lot || null,
    purityPercent: parsePurityPercent(row.purity),
    laboratory,
    verificationKey,
    verificationUrl,
    fileType: 'application/pdf',
    productSlug: row.id,
    productName: row.name,
    fileUrl: url,
    downloadUrl: url,
    previewUrl: previewUrl || null,
  }
}

const PRODUCT_COA_SELECT =
  'id, name, lot, purity, coa_url, coa_verification_key, coa_verification_url, coa_laboratory'
const PRODUCT_COA_SELECT_LEGACY = 'id, name, lot, purity, coa_url'

async function fetchRegisterCertificates() {
  if (!isSupabaseConfigured || !supabasePublic) return []
  const { data, error } = await supabasePublic
    .from('certificates')
    .select(
      'id, product_id, sample, lot_code, purity_percent, laboratory, verification_key, verification_url, file_url, sort_order, products(name)',
    )
    .eq('published', true)
    .neq('file_url', '')
    .order('sort_order', { ascending: true })
  if (error) {
    if (!String(error.message || '').includes('certificates')) {
      console.warn('Supabase certificates register failed:', error.message)
    }
    return []
  }
  return (data || []).map((row) => {
    const url = resolveCoaDocumentUrl(row.file_url)
    if (!url) return null
    return {
      id: `sb-cert-${row.id}`,
      source: 'supabase-register',
      sample: row.sample,
      lotCode: row.lot_code || null,
      purityPercent: row.purity_percent == null ? null : Number(row.purity_percent),
      laboratory: row.laboratory || 'Independent lab',
      verificationKey: row.verification_key || null,
      verificationUrl: row.verification_url || null,
      fileType: 'application/pdf',
      productSlug: row.product_id || null,
      productName: row.products?.name || row.sample,
      fileUrl: url,
      downloadUrl: url,
      previewUrl: null,
    }
  }).filter(Boolean)
}

async function fetchSupabaseCertificates() {
  if (!isSupabaseConfigured || !supabasePublic) return []
  const fromRegister = await fetchRegisterCertificates()
  let productsQuery = supabasePublic
    .from('products')
    .select(PRODUCT_COA_SELECT)
    .eq('active', true)
    .not('coa_url', 'is', null)

  let { data: products, error: pErr } = await productsQuery
  if (pErr?.message?.includes('coa_verification')) {
    ;({ data: products, error: pErr } = await supabasePublic
      .from('products')
      .select(PRODUCT_COA_SELECT_LEGACY)
      .eq('active', true)
      .not('coa_url', 'is', null))
  }

  const { data: variants, error: vErr } = await supabasePublic
    .from('product_variants')
    .select('product_id, coa_url, label')
    .eq('active', true)
    .not('coa_url', 'is', null)

  if (pErr || vErr) {
    console.warn(
      'Supabase COA query failed:',
      pErr?.message || vErr?.message || 'unknown error',
    )
    return []
  }

  const bySlug = new Map()
  for (const row of products || []) {
    const mapped = mapSupabaseProduct(row)
    if (mapped) bySlug.set(row.id, mapped)
  }

  for (const variant of variants || []) {
    if (bySlug.has(variant.product_id)) continue
    const url = resolveCoaDocumentUrl(variant.coa_url)
    if (!url) continue
    const previewPath = coaPreviewStoragePath(variant.coa_url)
    const previewUrl = previewPath ? resolveCoaDocumentUrl(previewPath) : null
    bySlug.set(variant.product_id, {
      id: `sb-variant-${variant.product_id}-${variant.label}`,
      source: 'supabase',
      sample: variant.label,
      lotCode: null,
      purityPercent: null,
      laboratory: 'Independent lab',
      verificationKey: null,
      verificationUrl: null,
      fileType: 'application/pdf',
      productSlug: variant.product_id,
      productName: variant.label,
      fileUrl: url,
      downloadUrl: url,
      previewUrl: previewUrl || null,
    })
  }

  return mergeCertificateLists(fromRegister, [...bySlug.values()])
}

function slugKey(row) {
  const slug = String(row.productSlug || '').toLowerCase().trim()
  if (slug) return `slug:${slug}`
  return (
    String(row.lotCode || row.id || row.sample || '')
      .toLowerCase()
      .trim() || row.id
  )
}

/** Fill verification / lab fields on Supabase rows from matching Nexum API entries. */
function enrichSupabaseWithNexum(primary, nexumRows) {
  const nexumBySlug = new Map()
  for (const row of nexumRows) {
    const slug = String(row.productSlug || '').toLowerCase().trim()
    if (slug && !nexumBySlug.has(slug)) nexumBySlug.set(slug, row)
  }

  return primary.map((row) => {
    const slug = String(row.productSlug || '').toLowerCase().trim()
    const nexum = slug ? nexumBySlug.get(slug) : null
    if (!nexum) return row

    return {
      ...row,
      sample: nexum.sample || row.sample,
      lotCode: row.lotCode || nexum.lotCode,
      purityPercent: row.purityPercent ?? nexum.purityPercent,
      laboratory:
        row.laboratory && row.laboratory !== 'Independent lab'
          ? row.laboratory
          : nexum.laboratory || row.laboratory,
      verificationKey: row.verificationKey || nexum.verificationKey,
      verificationUrl: row.verificationUrl || nexum.verificationUrl,
    }
  })
}

function mergeCertificateLists(primary, secondary) {
  const enrichedPrimary = enrichSupabaseWithNexum(primary, secondary)
  const byKey = new Map()

  for (const row of enrichedPrimary) {
    byKey.set(slugKey(row), row)
  }
  for (const row of secondary) {
    const key = slugKey(row)
    if (!byKey.has(key)) byKey.set(key, row)
  }
  return [...byKey.values()]
}

/**
 * Prefer Supabase when `coa_url` is set (local PDF + preview in storage);
 * merge in Nexum API rows for any products not yet mirrored in storage.
 */
export async function fetchPublishedCertificates() {
  try {
    const fromSupabase = await fetchSupabaseCertificates()
    if (fromSupabase.length) {
      // Admin register + product COAs — do not wait on Nexum API (dev proxy often times out).
      return fromSupabase
    }
    const fromNexum = await fetchNexumPublishedCertificates({ timeoutMs: 8000 })
    if (fromNexum.length) return fromNexum
    return []
  } catch (err) {
    console.warn('fetchPublishedCertificates failed:', err instanceof Error ? err.message : err)
    try {
      const fromSupabase = await fetchSupabaseCertificates()
      if (fromSupabase.length) return fromSupabase
      return await fetchNexumPublishedCertificates({ timeoutMs: 8000 })
    } catch {
      return []
    }
  }
}

export function verificationSite(url) {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}