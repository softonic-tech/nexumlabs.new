/**
 * Extract nexum-product-images-transparent.zip, upload PNGs to Supabase
 * product-images bucket, and set product_variants.img (via website-image-mapping.csv).
 *
 *   node admin/scripts/seed-nexum-transparent-images.mjs
 *   node admin/scripts/seed-nexum-transparent-images.mjs --zip=./nexum-product-images-transparent.zip
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { basename, dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')

function loadEnvFile(path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (!m) continue
    const key = m[1]
    let val = m[2].replace(/^['"]|['"]$/g, '')
    if (!process.env[key]) process.env[key] = val
  }
}

loadEnvFile(join(root, 'admin/.env'))
loadEnvFile(join(root, '.env'))
loadEnvFile(join(root, 'backend/.env'))

const zipArg = process.argv.find((a) => a.startsWith('--zip='))
const ZIP_PATH = zipArg ? zipArg.slice('--zip='.length) : join(root, 'nexum-product-images-transparent.zip')
const EXTRACT_DIR = join(root, '.cache', 'nexum-product-images-transparent')
const CSV_REL = 'nexum-product-images-transparent/website-image-mapping.csv'
const BUCKET = 'product-images'

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

if (!url || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (admin/.env or .env)')
  process.exit(1)
}

if (!existsSync(ZIP_PATH)) {
  console.error(`Zip not found: ${ZIP_PATH}`)
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const PRODUCT_ALIASES = {
  bacwater: 'bac-water',
  retatrutida: 'reta',
  bpc157: 'bpc-157',
  tirzepatide: 'tirzepatida',
  tesamorelin: 'tesamorelina',
  cagrilintide: 'cagrilintida',
  ghkcu: 'ghkcu',
  'mots-c': 'mots-c',
}

const SKU_TO_DOSE = {
  rt5: '5mg',
  rt10: '10mg',
  rt15: '15mg',
  rt20: '20mg',
  rt30: '30mg',
  ghkcu50: '50mg',
  ghkcu100: '100mg',
  tirzepatida20: '20mg',
  tirzepatida30: '30mg',
  'mots-c': '40mg',
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/)
  const rows = []
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line.trim()) continue
    const parts = []
    let cur = ''
    let inQ = false
    for (let c = 0; c < line.length; c += 1) {
      const ch = line[c]
      if (ch === '"') {
        inQ = !inQ
        continue
      }
      if (ch === ',' && !inQ) {
        parts.push(cur)
        cur = ''
        continue
      }
      cur += ch
    }
    parts.push(cur)
    if (parts.length < 3) continue
    const [websiteProduct, role, pngPath] = parts
    rows.push({
      websiteProduct: websiteProduct.trim(),
      role: role.trim(),
      pngPath: pngPath.trim(),
    })
  }
  return rows
}

function doseFromPngPath(pngPath) {
  const name = basename(pngPath, '.png').toLowerCase()
  const dash = name.match(/-(\d+(?:\.\d+)?)(mg|ml)\b/)
  if (dash) return `${dash[1]}${dash[2]}`
  const tight = name.match(/(\d+(?:\.\d+)?)(mg|ml)$/)
  if (tight) return `${tight[1]}${tight[2]}`
  if (name.includes('mots-c')) return '40mg'
  return null
}

function resolveProductId(websiteSlug, productIds) {
  const raw = websiteSlug.toLowerCase()
  if (productIds.has(raw)) return raw
  const alias = PRODUCT_ALIASES[raw]
  if (alias && productIds.has(alias)) return alias
  for (const id of productIds) {
    if (id.replace(/-/g, '') === raw.replace(/-/g, '')) return id
  }
  return null
}

function pickVariant(variants, role, pngPath) {
  const dose = doseFromPngPath(pngPath)
  const roleKey = role.toLowerCase().replace(/[^a-z0-9+]/g, '')
  const skuDose = SKU_TO_DOSE[roleKey]

  if (dose) {
    const byKey = variants.find((v) => v.variant_key.toLowerCase() === dose)
    if (byKey) return byKey
    const byLabel = variants.find((v) => String(v.label).toLowerCase().includes(dose))
    if (byLabel) return byLabel
  }

  if (skuDose) {
    const hit = variants.find((v) => v.variant_key.toLowerCase() === skuDose)
    if (hit) return hit
  }

  if (variants.length === 1) return variants[0]

  if (role === 'main-01' && dose) {
    const hit = variants.find((v) => v.variant_key.toLowerCase() === dose)
    if (hit) return hit
  }

  if (role !== 'main-01' && role !== 'accessory') {
    const loose = variants.find((v) => v.variant_key.toLowerCase() === roleKey)
    if (loose) return loose
  }

  return null
}

function extractZip() {
  rmSync(EXTRACT_DIR, { recursive: true, force: true })
  mkdirSync(EXTRACT_DIR, { recursive: true })
  console.log(`Extracting ${ZIP_PATH} → ${EXTRACT_DIR}`)
  execFileSync('unzip', ['-q', '-o', ZIP_PATH, '-d', EXTRACT_DIR], { stdio: 'inherit' })
}

async function main() {
  extractZip()

  const csvPath = join(EXTRACT_DIR, CSV_REL)
  if (!existsSync(csvPath)) {
    console.error(`Missing mapping CSV: ${csvPath}`)
    process.exit(1)
  }

  const rows = parseCsv(readFileSync(csvPath, 'utf8'))
  console.log(`Parsed ${rows.length} mapping rows`)

  const { data: products, error: pErr } = await supabase.from('products').select('id')
  if (pErr) {
    console.error('Failed to load products:', pErr.message)
    process.exit(1)
  }
  const productIds = new Set((products || []).map((p) => p.id))

  const { data: variants, error: vErr } = await supabase
    .from('product_variants')
    .select('id, product_id, variant_key, label, img')
  if (vErr) {
    console.error('Failed to load variants:', vErr.message)
    process.exit(1)
  }

  const variantsByProduct = new Map()
  for (const v of variants || []) {
    const list = variantsByProduct.get(v.product_id) || []
    list.push(v)
    variantsByProduct.set(v.product_id, list)
  }

  /** @type {Map<string, string>} storagePath -> publicUrl */
  const uploadedUrls = new Map()
  /** @type {Map<string, string>} variantUuid -> publicUrl */
  const variantUpdates = new Map()

  for (const row of rows) {
    const productId = resolveProductId(row.websiteProduct, productIds)
    if (!productId) {
      console.warn(`  · no product for website slug "${row.websiteProduct}"`)
      continue
    }

    const productVariants = variantsByProduct.get(productId) || []
    if (!productVariants.length) {
      console.warn(`  · no variants for ${productId}`)
      continue
    }

    let target = pickVariant(productVariants, row.role, row.pngPath)
    if (!target && row.role === 'accessory') {
      target = productVariants[0]
    }
    if (!target && row.role === 'main-01') {
      target = productVariants.find((v) => v.sort_order === 0) || productVariants[0]
    }
    if (!target) {
      console.warn(`  · no variant match ${productId} role=${row.role} file=${row.pngPath}`)
      continue
    }

    const localFile = join(EXTRACT_DIR, 'nexum-product-images-transparent', row.pngPath)
    if (!existsSync(localFile)) {
      console.warn(`  · missing file ${localFile}`)
      continue
    }

    const storagePath = `${productId}/${target.variant_key}-transparent.png`
    const cacheKey = storagePath

    if (!uploadedUrls.has(cacheKey)) {
      const buf = readFileSync(localFile)
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(storagePath, buf, {
        contentType: 'image/png',
        upsert: true,
        cacheControl: '31536000',
      })
      if (upErr) {
        console.error(`  ✗ upload ${storagePath}: ${upErr.message}`)
        continue
      }
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
      uploadedUrls.set(cacheKey, data.publicUrl)
      console.log(`  ✓ uploaded ${row.pngPath} → ${storagePath}`)
    }

    const publicUrl = uploadedUrls.get(cacheKey)
    const prev = variantUpdates.get(target.id)
    if (prev === publicUrl) continue
    if (row.role === 'main-01' && prev) continue
    if (row.role !== 'main-01' || !prev) {
      variantUpdates.set(target.id, publicUrl)
    }
  }

  let updated = 0
  for (const [variantId, img] of variantUpdates) {
    const { error } = await supabase.from('product_variants').update({ img }).eq('id', variantId)
    if (error) {
      console.error(`  ✗ update variant ${variantId}: ${error.message}`)
    } else {
      updated += 1
    }
  }

  const publicProductsDir = join(root, 'public/products')
  mkdirSync(publicProductsDir, { recursive: true })
  let copied = 0
  for (const row of rows) {
    if (row.role === 'main-01') continue
    const localFile = join(EXTRACT_DIR, 'nexum-product-images-transparent', row.pngPath)
    if (!existsSync(localFile)) continue
    const outName = basename(row.pngPath)
    const dest = join(publicProductsDir, outName)
    try {
      const buf = readFileSync(localFile)
      if (!existsSync(dest) || readFileSync(dest).length !== buf.length) {
        writeFileSync(dest, buf)
        copied += 1
      }
    } catch {
      // optional local mirror
    }
  }

  console.log(`\nDone. Uploaded ${uploadedUrls.size} unique objects, updated ${updated} variants.`)
  if (copied) console.log(`Copied ${copied} files to public/products/ for local fallback.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})