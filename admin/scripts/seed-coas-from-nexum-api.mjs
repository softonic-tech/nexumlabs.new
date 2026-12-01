/**
 * Pull published certificates from live Nexum API → Supabase coa-documents + products.coa_url
 *
 *   npm run seed:coas
 *   npm run seed:coas -- --force   # replace existing coa_url
 *
 * Stores per product:
 *   coa-documents/{productId}/certificate.pdf
 *   coa-documents/{productId}/preview.webp
 *   products.coa_url = "{productId}/certificate.pdf" (storage path)
 *   products.coa_verification_key / coa_verification_url / coa_laboratory (from Nexum API)
 *
 * Env (admin/.env or repo .env):
 *   VITE_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY
 *   VITE_NEXUM_API_URL (optional; defaults to https://api.nexumlabs.eu)
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const BUCKET = 'coa-documents'
const FORCE = process.argv.includes('--force')

function loadEnvFile(path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (!m) continue
    const key = m[1]
    const val = m[2].replace(/^['"]|['"]$/g, '')
    if (!process.env[key]) process.env[key] = val
  }
}

loadEnvFile(join(root, 'admin/.env'))
loadEnvFile(join(root, '.env'))

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  ''
const NEXUM_API = (process.env.VITE_NEXUM_API_URL || 'https://api.nexumlabs.eu').replace(/\/$/, '')

if (!url || !serviceKey) {
  console.error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in admin/.env')
  process.exit(1)
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const SLUG_TO_PRODUCT_ID = {
  reta: 'reta',
  retatrutida: 'reta',
  rt: 'reta',
  ghkcu: 'ghkcu',
  'ghk-cu': 'ghkcu',
  selank: 'selank',
}

function productIdCandidates(nexumSlug) {
  if (!nexumSlug) return []
  const raw = String(nexumSlug).trim().toLowerCase()
  const aliased = SLUG_TO_PRODUCT_ID[raw]
  const out = new Set()
  if (aliased) out.add(aliased)
  out.add(raw)
  out.add(raw.slice(0, 64))
  return [...out]
}

function productDisplayName(item) {
  const t = Array.isArray(item.product?.translations) ? item.product.translations : []
  const en = t.find((r) => r?.locale === 'en' && r?.name)
  return (en?.name || t[0]?.name || item.sample || '').trim()
}

const PRODUCT_COA_SELECT_FULL =
  'id, coa_url, name, lot, purity, coa_verification_key, coa_verification_url, coa_laboratory'
const PRODUCT_COA_SELECT_LEGACY = 'id, coa_url, name, lot, purity'

function productCoaSelect(hasVerificationColumns) {
  return hasVerificationColumns ? PRODUCT_COA_SELECT_FULL : PRODUCT_COA_SELECT_LEGACY
}

async function findProductForCertificate(sb, item, hasVerificationColumns) {
  const select = productCoaSelect(hasVerificationColumns)
  const slug = item.product?.slug
  for (const id of productIdCandidates(slug)) {
    const { data, error } = await sb.from('products').select(select).eq('id', id).maybeSingle()
    if (!error && data) return data
  }

  const label = productDisplayName(item)
  if (label) {
    const { data, error } = await sb
      .from('products')
      .select(select)
      .ilike('name', label)
      .limit(1)
      .maybeSingle()
    if (!error && data) return data
  }

  if (item.sample) {
    const { data, error } = await sb
      .from('products')
      .select(select)
      .ilike('name', `%${String(item.sample).split(/\s+/)[0]}%`)
      .limit(1)
      .maybeSingle()
    if (!error && data) return data
  }

  return null
}

function isBlank(value) {
  return value === null || value === undefined || !String(value).trim()
}

/** Nexum → products columns; only fill gaps unless --force. */
function buildNexumMetadataPatch(existing, item, force) {
  const patch = {}

  if (item.lotCode && (force || isBlank(existing.lot))) {
    patch.lot = item.lotCode
  }
  if (
    item.purityPercent != null &&
    Number.isFinite(item.purityPercent) &&
    (force || isBlank(existing.purity))
  ) {
    patch.purity = `${item.purityPercent}%`
  }
  if (item.verificationKey && (force || isBlank(existing.coa_verification_key))) {
    patch.coa_verification_key = item.verificationKey
  }
  if (item.verificationUrl && (force || isBlank(existing.coa_verification_url))) {
    patch.coa_verification_url = item.verificationUrl
  }
  if (item.laboratory && (force || isBlank(existing.coa_laboratory))) {
    patch.coa_laboratory = item.laboratory
  }

  return patch
}

const BUCKET_OPTIONS = {
  public: true,
  fileSizeLimit: 10 * 1024 * 1024,
  allowedMimeTypes: ['application/pdf', 'image/webp', 'image/jpeg', 'image/png'],
}

async function ensureBucket() {
  const { data: buckets, error } = await sb.storage.listBuckets()
  if (error) {
    console.warn('Could not list buckets:', error.message)
    return
  }
  const exists = buckets?.some((b) => b.id === BUCKET || b.name === BUCKET)
  if (!exists) {
    const { error: createErr } = await sb.storage.createBucket(BUCKET, BUCKET_OPTIONS)
    if (createErr && !/already exists/i.test(createErr.message)) {
      throw createErr
    }
    return
  }

  const { error: updateErr } = await sb.storage.updateBucket(BUCKET, {
    public: BUCKET_OPTIONS.public,
    fileSizeLimit: BUCKET_OPTIONS.fileSizeLimit,
    allowedMimeTypes: BUCKET_OPTIONS.allowedMimeTypes,
  })
  if (updateErr) {
    console.warn('Could not update bucket mime types:', updateErr.message)
  }
}

async function fetchCertificates() {
  const res = await fetch(`${NEXUM_API}/v1/certificates`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Nexum GET /v1/certificates → ${res.status}`)
  const body = await res.json()
  return Array.isArray(body.items) ? body.items : []
}

async function downloadCertificatePdf(certificateId) {
  const fileUrl = `${NEXUM_API}/v1/certificates/${encodeURIComponent(certificateId)}/file`
  const res = await fetch(fileUrl)
  if (!res.ok) throw new Error(`download pdf ${certificateId} → ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const ct = (res.headers.get('content-type') || 'application/pdf').split(';')[0].trim()
  return { buf, contentType: ct || 'application/pdf' }
}

async function downloadCertificatePreview(certificateId) {
  const previewUrl = `${NEXUM_API}/v1/certificates/${encodeURIComponent(certificateId)}/preview`
  const res = await fetch(previewUrl)
  if (!res.ok) throw new Error(`download preview ${certificateId} → ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const ct = (res.headers.get('content-type') || 'image/webp').split(';')[0].trim()
  return { buf, contentType: ct || 'image/webp' }
}

async function main() {
  console.log(`Nexum API: ${NEXUM_API}`)
  console.log(`Supabase: ${url}`)
  if (FORCE) console.log('Mode: --force (overwrite existing coa_url)')

  const probe = await sb.from('products').select('id, coa_url, coa_verification_key').limit(1)
  if (probe.error?.message?.includes('coa_url')) {
    console.error('Column products.coa_url missing — run admin/supabase/product-coa.sql first.')
    process.exit(1)
  }
  const hasVerificationColumns = !probe.error?.message?.includes('coa_verification')
  if (!hasVerificationColumns) {
    console.warn(
      'COA verification columns missing — run admin/supabase/coa-verification.sql in Supabase SQL.',
    )
    console.warn('Continuing: PDF sync only; verification keys still load from Nexum API in the app.\n')
  }

  await ensureBucket()

  const items = await fetchCertificates()
  console.log(`Found ${items.length} published certificate(s) on Nexum`)

  let uploaded = 0
  let updated = 0
  let metaUpdated = 0
  let skipped = 0

  for (const item of items) {
    const nexumSlug = item.product?.slug
    const existing = await findProductForCertificate(sb, item, hasVerificationColumns)
    if (!existing) {
      console.warn(`  ! no product for slug "${nexumSlug || '?'}" (${item.sample}) — seed catalogue first`)
      skipped += 1
      continue
    }

    const productId = existing.id
    const metaPatch = hasVerificationColumns
      ? buildNexumMetadataPatch(existing, item, FORCE)
      : {}
    if (Object.keys(metaPatch).length > 0) {
      const { error: metaErr } = await sb.from('products').update(metaPatch).eq('id', productId)
      if (metaErr) {
        console.error(`  ✗ metadata ${productId}: ${metaErr.message}`)
      } else {
        metaUpdated += 1
        const key = metaPatch.coa_verification_key || existing.coa_verification_key
        console.log(
          `  ↳ ${productId}: verification${key ? ` ${key}` : ''} synced from Nexum`,
        )
      }
    }

    const hasCoa = existing.coa_url && String(existing.coa_url).trim()
    if (hasCoa && !FORCE) {
      console.log(`  · ${productId}: coa_url already set — PDF skip (use --force to replace)`)
      continue
    }

    let pdf
    let preview
    try {
      pdf = await downloadCertificatePdf(item.id)
      preview = await downloadCertificatePreview(item.id)
    } catch (err) {
      console.error(`  ✗ ${productId}: ${err.message}`)
      skipped += 1
      continue
    }

    const pdfPath = `${productId}/certificate.pdf`
    const previewPath = `${productId}/preview.webp`

    const { error: upErr } = await sb.storage.from(BUCKET).upload(pdfPath, pdf.buf, {
      contentType: pdf.contentType,
      upsert: true,
      cacheControl: '31536000',
    })
    if (upErr) {
      console.error(`  ✗ upload ${pdfPath}: ${upErr.message}`)
      skipped += 1
      continue
    }

    const { error: prevErr } = await sb.storage.from(BUCKET).upload(previewPath, preview.buf, {
      contentType: preview.contentType,
      upsert: true,
      cacheControl: '31536000',
    })
    if (prevErr) {
      console.warn(`  ! preview ${previewPath}: ${prevErr.message}`)
    }

    const patch = { coa_url: pdfPath }
    if (hasVerificationColumns) {
      Object.assign(patch, buildNexumMetadataPatch({}, item, true))
    } else {
      if (item.lotCode) patch.lot = item.lotCode
      if (item.purityPercent != null && Number.isFinite(item.purityPercent)) {
        patch.purity = `${item.purityPercent}%`
      }
    }

    const { error: updErr } = await sb.from('products').update(patch).eq('id', productId)
    if (updErr) {
      console.error(`  ✗ update ${productId}: ${updErr.message}`)
      skipped += 1
      continue
    }

    uploaded += 1
    updated += 1
    console.log(
      `  ✓ ${productId} ← ${item.sample || item.lotCode || item.id} (${(pdf.buf.length / 1024).toFixed(0)} KB)`,
    )
  }

  console.log(
    `\nDone. PDF uploaded: ${uploaded}, products updated: ${updated}, verification synced: ${metaUpdated}, skipped: ${skipped}.`,
  )
  if (skipped && !FORCE) {
    console.log('Tip: run with --force to replace existing Supabase COA URLs.')
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})