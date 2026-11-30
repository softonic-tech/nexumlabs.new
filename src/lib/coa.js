import { resolveCoaDocumentUrl } from './coa-storage'
import { fetchNexumPublishedCertificates } from './nexum-certificates'
import { isSupabaseConfigured, supabasePublic } from './supabase'

function parsePurityPercent(text) {
  if (text === null || text === undefined) return null
  const m = String(text).match(/(\d+(?:\.\d+)?)/)
  return m ? Number(m[1]) : null
}

function mapSupabaseProduct(row) {
  const url = resolveCoaDocumentUrl(row.coa_url)
  if (!url) return null
  return {
    id: `sb-product-${row.id}`,
    source: 'supabase',
    sample: row.name,
    lotCode: row.lot || null,
    purityPercent: parsePurityPercent(row.purity),
    laboratory: 'Independent lab',
    verificationKey: null,
    verificationUrl: null,
    fileType: 'application/pdf',
    productSlug: row.id,
    productName: row.name,
    fileUrl: url,
    downloadUrl: url,
    previewUrl: null,
  }
}

async function fetchSupabaseCertificates() {
  if (!isSupabaseConfigured || !supabasePublic) return []
  const [{ data: products, error: pErr }, { data: variants, error: vErr }] = await Promise.all([
    supabasePublic
      .from('products')
      .select('id, name, lot, purity, coa_url')
      .eq('active', true)
      .not('coa_url', 'is', null),
    supabasePublic
      .from('product_variants')
      .select('product_id, coa_url, label')
      .eq('active', true)
      .not('coa_url', 'is', null),
  ])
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
      previewUrl: null,
    })
  }

  return [...bySlug.values()]
}

/**
 * Published COAs: Supabase `coa_url` first; if none, optional Nexum public API
 * (`VITE_NEXUM_API_URL`) until PDFs are seeded into storage.
 */
export async function fetchPublishedCertificates() {
  try {
    const fromSupabase = await fetchSupabaseCertificates()
    if (fromSupabase.length) return fromSupabase
    return await fetchNexumPublishedCertificates()
  } catch (err) {
    console.warn('fetchPublishedCertificates failed:', err instanceof Error ? err.message : err)
    return fetchNexumPublishedCertificates()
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