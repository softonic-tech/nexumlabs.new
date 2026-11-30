/**
 * Clean Tiger catalogue tables + product-images bucket, then load products,
 * stock and vial images from the live Nexum API (with local asset fallback).
 *
 *   node admin/scripts/reset-and-seed-from-nexum-api.mjs
 *
 * Requires admin/.env:
 *   VITE_SUPABASE_URL=https://kxregzsgemiqelhuaabs.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY=...
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync, readdirSync } from 'fs'
import { basename, dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const ASSETS_DIR = join(root, 'public/assets/products')
const BUCKET = 'product-images'
const NEXUM_API = (process.env.VITE_NEXUM_API_URL || 'https://api.nexumlabs.eu').replace(/\/$/, '')
const CONTENT_LOCALE = process.env.SEED_LOCALE || 'en'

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

if (!url || !serviceKey) {
  console.error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in admin/.env')
  process.exit(1)
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

/** Store Nexum category slugs in `products.cat` (matches `/v1/categories`). */
const HUE = {
  essentials: '#e8a020',
  bundles: '#d4a85a',
  metabolico: '#f7c04a',
  cienciadelapiel: '#efb56a',
  nootropicos: '#c89b4a',
  longevidad: '#d4a85a',
  miociencia: '#e8a020',
  investigaciondetejidos: '#f7c04a',
  lab: '#b8873d',
}

function pickTranslation(rows, locale) {
  if (!Array.isArray(rows) || !rows.length) return null
  return rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale === 'es') ?? rows[0]
}

function categoryName(category, locale) {
  const names = category?.name
  if (!names || typeof names !== 'object') return category?.slug || ''
  return names[locale] ?? names.es ?? names.en ?? category.slug
}

function variantKeyFromVariant(variant) {
  const size = variant?.options?.size || variant?.options?.dosage
  if (size) return String(size).toLowerCase().replace(/\s+/g, '')
  if (variant?.sku) return String(variant.sku).toLowerCase()
  return 'default'
}

function variantLabel(variant) {
  const size = variant?.options?.size || variant?.options?.dosage
  if (size) return String(size).toUpperCase()
  return variant?.sku || 'Standard'
}

function localAssetIndex() {
  const map = new Map()
  if (!existsSync(ASSETS_DIR)) return map
  for (const file of readdirSync(ASSETS_DIR)) {
    if (!/\.(png|webp|jpg)$/i.test(file)) continue
    map.set(file.toLowerCase(), join(ASSETS_DIR, file))
  }
  return map
}

const SLUG_ALIASES = {
  bacwater: 'bac-water',
  'bac-water': 'bac-water',
  retatrutida: 'rt',
  reta: 'reta',
  tirzepatide: 'tirzepatide',
  'bpc-157': 'bpc-157',
  bpc157: 'bpc-157',
}

function resolveLocalPath(slug, variantKey, assets) {
  const base = SLUG_ALIASES[slug] || slug
  const vk = variantKey.replace(/[^a-z0-9]/gi, '')
  const candidates = [
    `${base}-${vk}.png`,
    `${base}-${variantKey}.png`,
    `${slug}-${vk}.png`,
    `${slug}-${variantKey}.png`,
    `${base}.png`,
  ]
  for (const name of candidates) {
    const hit = assets.get(name.toLowerCase())
    if (hit) return hit
  }
  for (const [name, path] of assets) {
    if (name.startsWith(`${base}-`) || name.startsWith(`${slug}-`)) return path
  }
  return null
}

async function fetchAllProducts(locale) {
  const items = []
  let cursor
  for (let page = 0; page < 100; page += 1) {
    const u = new URL(`${NEXUM_API}/v1/products`)
    u.searchParams.set('limit', '100')
    u.searchParams.set('sort', 'manual')
    u.searchParams.set('locale', locale)
    if (cursor) u.searchParams.set('cursor', cursor)
    const res = await fetch(u)
    if (!res.ok) throw new Error(`Nexum API ${res.status}`)
    const body = await res.json()
    items.push(...(body.items || []))
    if (!body.hasMore || !body.nextCursor) break
    cursor = body.nextCursor
  }
  return items.filter((p) => p.listed !== false)
}

async function ensureBucket() {
  const { data: buckets, error } = await sb.storage.listBuckets()
  if (error) throw error
  if (!buckets?.some((b) => b.name === BUCKET)) {
    const { error: createErr } = await sb.storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: 5242880,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    })
    if (createErr) throw createErr
  }
}

async function listAllStoragePaths(prefix = '') {
  const out = []
  const { data, error } = await sb.storage.from(BUCKET).list(prefix, { limit: 1000 })
  if (error) return out
  for (const entry of data || []) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.id) out.push(path)
    else {
      const nested = await listAllStoragePaths(path)
      out.push(...nested)
    }
  }
  return out
}

async function emptyBucket() {
  const paths = await listAllStoragePaths()
  if (!paths.length) return
  const chunk = 100
  for (let i = 0; i < paths.length; i += chunk) {
    const { error } = await sb.storage.from(BUCKET).remove(paths.slice(i, i + chunk))
    if (error) throw error
  }
}

async function uploadBuffer(storagePath, buf, contentType) {
  const { error } = await sb.storage.from(BUCKET).upload(storagePath, buf, {
    contentType,
    upsert: true,
    cacheControl: '31536000',
  })
  if (error) throw error
  const { data } = sb.storage.from(BUCKET).getPublicUrl(storagePath)
  return data.publicUrl
}

const uploadedByRemote = new Map()

function remoteFileSuffix(remoteUrl) {
  const base = basename(new URL(remoteUrl).pathname)
  const stem = base.replace(/\.[a-z0-9]+$/i, '')
  return stem.slice(-24) || 'nexum'
}

async function downloadToBucket(storagePath, remoteUrl) {
  const res = await fetch(remoteUrl)
  if (!res.ok) {
    console.warn(`  ! download ${remoteUrl} → ${res.status}`)
    return ''
  }
  const buf = Buffer.from(await res.arrayBuffer())
  const ct = res.headers.get('content-type') || 'image/png'
  const ext = ct.includes('webp')
    ? 'webp'
    : ct.includes('jpeg') || ct.includes('jpg')
      ? 'jpg'
      : 'png'
  const path = storagePath.includes('.') ? storagePath : `${storagePath}.${ext}`
  return uploadBuffer(path, buf, ct.split(';')[0] || 'image/png')
}

/** Always Nexum CDN — never Tigerlab static assets (those drift from production). */
async function resolveImageUrl(product, variant) {
  const slug = product.slug
  const vk = variantKeyFromVariant(variant).replace(/[^a-z0-9_-]/gi, '-')
  const remote = variant.image?.url || product.media?.[0]?.url

  if (!remote) {
    console.warn(`  ! no remote image for ${slug}/${vk}`)
    return ''
  }

  if (uploadedByRemote.has(remote)) {
    return uploadedByRemote.get(remote)
  }

  const suffix = remoteFileSuffix(remote)
  const url = await downloadToBucket(`${slug}/${vk}-${suffix}`, remote)
  if (url) uploadedByRemote.set(remote, url)
  return url
}

async function main() {
  console.log(`Nexum API: ${NEXUM_API}`)
  console.log(`Supabase: ${url}`)
  console.log('Fetching catalogue…')
  const apiProducts = await fetchAllProducts(CONTENT_LOCALE)
  console.log(`  ${apiProducts.length} listed products from API`)

  console.log('  Images: Nexum CDN only (no local Tiger assets)')

  await ensureBucket()
  console.log('Emptying product-images bucket…')
  await emptyBucket()

  console.log('Cleaning products / variants (orders cleared too)…')
  await sb.from('order_items').delete().gte('qty', 0)
  await sb.from('orders').delete().like('id', '%')
  await sb.from('product_variants').delete().like('product_id', '%')
  await sb.from('products').delete().like('id', '%')

  let productsOk = 0
  let variantsOk = 0

  for (let sortOrder = 0; sortOrder < apiProducts.length; sortOrder += 1) {
    const product = apiProducts[sortOrder]
    const tr = pickTranslation(product.translations, CONTENT_LOCALE)
    const isPack = product.kind === 'PACK'
    const catSlug = product.categories?.[0]?.slug || 'essentials'
    const cat = isPack ? 'bundles' : catSlug
    const productId = product.slug.slice(0, 64)

    const row = {
      id: productId,
      name: tr?.name || product.slug,
      aka: [],
      sub: stripHtml(tr?.shortDescription || '').slice(0, 500),
      tag: isPack ? 'PACK' : '',
      cat,
      category_label: categoryName(product.categories?.[0], CONTENT_LOCALE),
      cas: null,
      mw: '',
      lot: '',
      form: product.form === 'LIQUID' ? 'Sterile solution' : 'Lyophilised powder',
      purity: cat === 'lab' ? '' : '99%+',
      storage_lyophilised:
        cat === 'lab' ? 'Room temperature — protect from light' : '-20 °C — protect from light & moisture',
      storage_reconstituted: cat === 'lab' ? '' : '2–8 °C — use within 28 days',
      reconstitution: cat === 'lab' ? '' : 'Bacteriostatic water (recommended)',
      composition: [],
      perks: [],
      research_focus: [],
      description: stripHtml(tr?.shortDescription || tr?.description || '').slice(0, 2000),
      story: String(tr?.description || '').slice(0, 12000),
      hue: HUE[cat] || '#e8a020',
      active: true,
      sort_order: sortOrder,
    }

    const { error: pErr } = await sb.from('products').insert(row)
    if (pErr) {
      console.error(`✗ product ${productId}: ${pErr.message}`)
      continue
    }
    productsOk += 1
    console.log(`✓ ${productId}`)

    const variants = (product.variants || []).filter((v) => v.isActive !== false)
    for (let vi = 0; vi < variants.length; vi += 1) {
      const variant = variants[vi]
      const variantKey = variantKeyFromVariant(variant)
      const label = variantLabel(variant)
      const price = Math.round(Number(variant.price?.gross) || 0) / 100
      const stock = Math.max(0, Number(variant.inventory?.available) || 0)

      let imgUrl = ''
      try {
        imgUrl = await resolveImageUrl(product, variant)
      } catch (err) {
        console.warn(`  ! image ${variantKey}: ${err.message}`)
      }

      const { error: vErr } = await sb.from('product_variants').insert({
        product_id: productId,
        variant_key: variantKey,
        label,
        price,
        img: imgUrl,
        stock,
        active: stock > 0,
        sort_order: vi,
      })

      if (vErr) {
        console.error(`  ✗ ${variantKey}: ${vErr.message}`)
      } else {
        variantsOk += 1
        console.log(`  ✓ ${variantKey} · €${price.toFixed(2)} · stock ${stock}`)
      }
    }
  }

  console.log(`\nDone. Products: ${productsOk}, variants: ${variantsOk}.`)
  console.log('Set tigerlabz.com/.env VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY and restart Vite.')
  console.log('(Remove or comment VITE_NEXUM_API_URL in .env if you want the shop to read Supabase.)')
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})