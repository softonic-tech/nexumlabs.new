/**
 * Seed Tigerlabz catalogue into Supabase products + product_variants,
 * upload vial images to the product-images bucket, and point variants at
 * the public storage URLs.
 *
 *   # add SUPABASE_SERVICE_ROLE_KEY to admin/.env first
 *   node admin/scripts/seed-tigerlabz-catalogue.mjs
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'
import { basename, dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { CATEGORY_LABELS, PRODUCTS } from '../../src/data/catalogue.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')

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
  console.error(`
Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.

1) Supabase → Project Settings → API → copy service_role key
2) Add to admin/.env:
     SUPABASE_SERVICE_ROLE_KEY=eyJ...
3) Re-run:
     node admin/scripts/seed-tigerlabz-catalogue.mjs
`)
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const BUCKET = 'product-images'
const CAT_MAP = {
  glp: 'metabolic',
  recovery: 'recovery',
  longevity: 'longevity',
  cognitive: 'cognitive',
  skin: 'skin',
  lab: 'lab',
}

const HUE = {
  glp: '#f7c04a',
  recovery: '#e8a020',
  longevity: '#d4a85a',
  cognitive: '#c89b4a',
  skin: '#efb56a',
  lab: '#b8873d',
}

function fileFromImagePath(imagePath) {
  return basename(imagePath)
}

function localImagePath(imagePath) {
  return join(root, 'public', imagePath.replace(/^\//, ''))
}

async function ensureBucket() {
  const { data: buckets, error } = await supabase.storage.listBuckets()
  if (error) throw error
  if (buckets?.some((b) => b.id === BUCKET || b.name === BUCKET)) return
  const { error: createErr } = await supabase.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: 5242880,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  })
  if (createErr && !/already exists/i.test(createErr.message)) throw createErr
}

async function uploadImage(dbId, variantKey, imagePath) {
  const file = fileFromImagePath(imagePath)
  const absolute = localImagePath(imagePath)
  if (!existsSync(absolute)) {
    throw new Error(`Missing image file: ${absolute}`)
  }
  const buf = readFileSync(absolute)
  const storagePath = `${dbId}/${variantKey}.png`
  const { error } = await supabase.storage.from(BUCKET).upload(storagePath, buf, {
    contentType: 'image/png',
    upsert: true,
    cacheControl: '31536000',
  })
  if (error) throw error
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
  console.log(`  ✓ image ${file} → ${storagePath}`)
  return data.publicUrl
}

function buildProductRows() {
  const byDb = new Map()
  PRODUCTS.forEach((sku, index) => {
    const existing = byDb.get(sku.dbId)
    if (!existing) {
      byDb.set(sku.dbId, {
        product: {
          id: sku.dbId,
          name: sku.compound,
          aka: [],
          sub: sku.description,
          tag: sku.bestseller ? 'Best seller' : '',
          cat: CAT_MAP[sku.category] || sku.category,
          category_label: CATEGORY_LABELS[sku.category] || '',
          cas: null,
          mw: '',
          lot: '',
          form: sku.category === 'lab' ? 'Sterile solution' : 'Lyophilised powder',
          purity: sku.category === 'lab' ? '' : '99%+',
          storage_lyophilised:
            sku.category === 'lab'
              ? 'Room temperature — protect from light'
              : '-20 °C — protect from light & moisture',
          storage_reconstituted:
            sku.category === 'lab' ? '' : '2–8 °C — use within 28 days',
          reconstitution:
            sku.category === 'lab' ? '' : 'Bacteriostatic water (recommended)',
          composition: [],
          perks: [],
          research_focus: [],
          description: sku.description,
          story: `${sku.compound} research material from Tigerlabz.`,
          hue: HUE[sku.category] || '#e8a020',
          active: true,
          sort_order: index,
        },
        variants: [],
      })
    }
    const group = byDb.get(sku.dbId)
    if (sku.bestseller) group.product.tag = 'Best seller'
    group.variants.push({
      product_id: sku.dbId,
      variant_key: sku.variantKey,
      label: sku.size,
      price: sku.price,
      img: sku.image,
      stock: sku.lowStock ? 12 : 100,
      active: true,
      sort_order: group.variants.length,
      imagePath: sku.image,
      storefrontId: sku.id,
    })
  })
  return [...byDb.values()]
}

await ensureBucket()

const groups = buildProductRows()
let productsOk = 0
let variantsOk = 0

for (const { product, variants } of groups) {
  const { error: pErr } = await supabase.from('products').upsert(product, {
    onConflict: 'id',
  })
  if (pErr) {
    console.error(`✗ product ${product.id}: ${pErr.message}`)
    continue
  }
  productsOk += 1
  console.log(`✓ product ${product.id}`)

  for (const variant of variants) {
    let publicUrl = variant.img
    try {
      publicUrl = await uploadImage(product.id, variant.variant_key, variant.imagePath)
    } catch (err) {
      console.error(`  ✗ upload ${variant.variant_key}: ${err.message}`)
    }

    const { error: vErr } = await supabase.from('product_variants').upsert(
      {
        product_id: variant.product_id,
        variant_key: variant.variant_key,
        label: variant.label,
        price: variant.price,
        img: publicUrl,
        stock: variant.stock,
        active: variant.active,
        sort_order: variant.sort_order,
      },
      { onConflict: 'product_id,variant_key' },
    )

    if (vErr) {
      console.error(`  ✗ variant ${variant.variant_key}: ${vErr.message}`)
    } else {
      variantsOk += 1
      console.log(
        `  ✓ variant ${variant.variant_key} €${Number(variant.price).toFixed(2)} (${variant.storefrontId})`,
      )
    }
  }
}

console.log(`\nDone. Products: ${productsOk}, variants: ${variantsOk}.`)
console.log('Shop already uses /assets/products/*.png via catalogue.js.')
console.log('Admin Products page will show the uploaded Supabase image URLs.')
