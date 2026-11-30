/**
 * Pull published certificates from live Nexum API → Supabase coa-documents + products.coa_url
 *
 *   node admin/scripts/seed-coas-from-nexum-api.mjs
 *   node admin/scripts/seed-coas-from-nexum-api.mjs --force   # replace existing coa_url
 *
 * Requires admin/.env:
 *   VITE_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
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

const url = process.env.VITE_SUPABASE_URL || ''
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const NEXUM_API = (process.env.VITE_NEXUM_API_URL || 'https://api.nexumlabs.eu').replace(/\/$/, '')

if (!url || !serviceKey) {
  console.error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in admin/.env')
  process.exit(1)
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function mapProductId(nexumSlug) {
  if (!nexumSlug) return ''
  return String(nexumSlug).slice(0, 64)
}

async function ensureBucket() {
  const { data: buckets, error } = await sb.storage.listBuckets()
  if (error) {
    console.warn('Could not list buckets:', error.message)
    return
  }
  if (buckets?.some((b) => b.id === BUCKET || b.name === BUCKET)) return

  const { error: createErr } = await sb.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: 10 * 1024 * 1024,
    allowedMimeTypes: ['application/pdf'],
  })
  if (createErr && !/already exists/i.test(createErr.message)) {
    throw createErr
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
  if (!res.ok) throw new Error(`download ${certificateId} → ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const ct = (res.headers.get('content-type') || 'application/pdf').split(';')[0].trim()
  return { buf, contentType: ct || 'application/pdf' }
}

async function main() {
  console.log(`Nexum API: ${NEXUM_API}`)
  console.log(`Supabase: ${url}`)
  if (FORCE) console.log('Mode: --force (overwrite existing coa_url)')

  const probe = await sb.from('products').select('id, coa_url').limit(1)
  if (probe.error?.message?.includes('coa_url')) {
    console.error('Column products.coa_url missing — run admin/supabase/product-coa.sql first.')
    process.exit(1)
  }

  await ensureBucket()

  const items = await fetchCertificates()
  console.log(`Found ${items.length} published certificate(s) on Nexum`)

  let uploaded = 0
  let updated = 0
  let skipped = 0

  for (const item of items) {
    const nexumSlug = item.product?.slug
    const productId = mapProductId(nexumSlug)
    if (!productId) {
      console.warn(`  ! skip ${item.id}: no product slug`)
      skipped += 1
      continue
    }

    const { data: existing, error: findErr } = await sb
      .from('products')
      .select('id, coa_url, name')
      .eq('id', productId)
      .maybeSingle()

    if (findErr) {
      console.error(`  ✗ lookup ${productId}: ${findErr.message}`)
      skipped += 1
      continue
    }

    if (!existing) {
      console.warn(`  ! no product row "${productId}" (Nexum slug "${nexumSlug}") — seed catalogue first`)
      skipped += 1
      continue
    }

    const hasCoa = existing.coa_url && String(existing.coa_url).trim()
    if (hasCoa && !FORCE) {
      console.log(`  · ${productId}: coa_url already set — skip (use --force to replace)`)
      skipped += 1
      continue
    }

    let pdf
    try {
      pdf = await downloadCertificatePdf(item.id)
    } catch (err) {
      console.error(`  ✗ ${productId}: ${err.message}`)
      skipped += 1
      continue
    }

    const storagePath = `${productId}/certificate.pdf`
    const { error: upErr } = await sb.storage.from(BUCKET).upload(storagePath, pdf.buf, {
      contentType: pdf.contentType,
      upsert: true,
      cacheControl: '31536000',
    })
    if (upErr) {
      console.error(`  ✗ upload ${storagePath}: ${upErr.message}`)
      skipped += 1
      continue
    }

    const { data: pub } = sb.storage.from(BUCKET).getPublicUrl(storagePath)
    const publicUrl = pub.publicUrl

    const patch = { coa_url: publicUrl }
    if (item.lotCode) patch.lot = item.lotCode
    if (item.purityPercent != null && Number.isFinite(item.purityPercent)) {
      patch.purity = `${item.purityPercent}%`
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

  console.log(`\nDone. Uploaded: ${uploaded}, products updated: ${updated}, skipped: ${skipped}.`)
  if (skipped && !FORCE) {
    console.log('Tip: run with --force to replace existing Supabase COA URLs.')
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})