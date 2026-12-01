/**
 * Upsert bacteriostatic water (3 ml + 10 ml) and upload vial image from
 * nexum-product-images-transparent.zip (or public/products/bac-water.png).
 *
 *   npm run seed:bac-water
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const BUCKET = 'product-images'
const PRODUCT_ID = 'bac-water'

const VARIANTS = [
  { variant_key: '3ml', label: '3 ml', price: 3.99, sort_order: 0 },
  { variant_key: '10ml', label: '10 ml', price: 8.45, sort_order: 1 },
]

const ZIP_PATH = join(root, 'nexum-product-images-transparent.zip')
const ZIP_ENTRY = 'nexum-product-images-transparent/Accessories/bac-water.png'
const EXTRACT_DIR = join(root, '.cache', 'bac-water-seed')
const LOCAL_FALLBACK = join(root, 'public/products/bac-water.png')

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
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

if (!url || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function readBacImageBuffer() {
  if (existsSync(ZIP_PATH)) {
    rmSync(EXTRACT_DIR, { recursive: true, force: true })
    mkdirSync(EXTRACT_DIR, { recursive: true })
    execFileSync('unzip', ['-q', '-j', ZIP_PATH, ZIP_ENTRY, '-d', EXTRACT_DIR], { stdio: 'inherit' })
    const extracted = join(EXTRACT_DIR, 'bac-water.png')
    if (existsSync(extracted)) return readFileSync(extracted)
  }
  if (existsSync(LOCAL_FALLBACK)) return readFileSync(LOCAL_FALLBACK)
  console.error('No bac-water image — add zip or public/products/bac-water.png')
  process.exit(1)
}

async function ensureBucket() {
  const { data: buckets, error } = await supabase.storage.listBuckets()
  if (error) throw error
  if (!buckets?.some((b) => b.name === BUCKET)) {
    const { error: createErr } = await supabase.storage.createBucket(BUCKET, { public: true })
    if (createErr) throw createErr
  }
}

async function uploadVariantImage(variantKey, buf) {
  const storagePath = `${PRODUCT_ID}/${variantKey}-transparent.png`
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(storagePath, buf, {
    contentType: 'image/png',
    upsert: true,
    cacheControl: '31536000',
  })
  if (upErr) throw upErr
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
  return data.publicUrl
}

async function main() {
  await ensureBucket()
  const imageBuf = readBacImageBuffer()

  const productRow = {
    id: PRODUCT_ID,
    name: 'Bacteriostatic water',
    aka: [],
    sub: 'Sterile bacteriostatic water for laboratory reconstitution.',
    tag: '',
    cat: 'lab',
    category_label: 'Lab Supplies',
    cas: '',
    mw: '',
    lot: '',
    form: 'Sterile solution',
    purity: '',
    storage_lyophilised: 'Room temperature — protect from light',
    storage_reconstituted: '',
    reconstitution: '',
    composition: [],
    perks: [],
    research_focus: [],
    description:
      'Sterile bacteriostatic water for peptide reconstitution in laboratory settings.',
    story: '',
    hue: '#b8873d',
    active: true,
    sort_order: 980,
  }

  const { error: pErr } = await supabase.from('products').upsert(productRow, { onConflict: 'id' })
  if (pErr) {
    console.error('Product upsert failed:', pErr.message)
    process.exit(1)
  }
  console.log(`✓ product ${PRODUCT_ID}`)

  for (const variant of VARIANTS) {
    const publicUrl = await uploadVariantImage(variant.variant_key, imageBuf)
    const row = {
      product_id: PRODUCT_ID,
      variant_key: variant.variant_key,
      label: variant.label,
      price: variant.price,
      img: publicUrl,
      stock: 100,
      active: true,
      sort_order: variant.sort_order,
    }
    const { error: vErr } = await supabase
      .from('product_variants')
      .upsert(row, { onConflict: 'product_id,variant_key' })
    if (vErr) {
      console.error(`Variant ${variant.variant_key}:`, vErr.message)
      process.exit(1)
    }
    console.log(`✓ variant ${variant.variant_key} @ ${variant.price} — image set`)
  }

  console.log('\nDone. Bac water is available for upsell/cart (SKUs need images to appear on PDP).')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})