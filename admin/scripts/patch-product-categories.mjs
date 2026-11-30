/**
 * Align Tiger `products.cat` with Nexum category slugs from the live API.
 *   node admin/scripts/patch-product-categories.mjs
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const NEXUM_API = (process.env.VITE_NEXUM_API_URL || 'https://api.nexumlabs.eu').replace(/\/$/, '')
const LOCALE = process.env.SEED_LOCALE || 'en'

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

function categoryLabel(category) {
  const names = category?.name
  if (!names || typeof names !== 'object') return category?.slug || ''
  return names[LOCALE] ?? names.en ?? names.es ?? category.slug
}

async function fetchAllProducts() {
  const items = []
  let cursor
  for (let page = 0; page < 100; page += 1) {
    const u = new URL(`${NEXUM_API}/v1/products`)
    u.searchParams.set('limit', '100')
    u.searchParams.set('sort', 'manual')
    u.searchParams.set('locale', LOCALE)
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

async function main() {
  const apiProducts = await fetchAllProducts()
  let updated = 0
  for (const product of apiProducts) {
    const id = product.slug.slice(0, 64)
    const isPack = product.kind === 'PACK'
    const cat = isPack ? 'bundles' : product.categories?.[0]?.slug || 'essentials'
    const category_label = isPack
      ? 'Bundles'
      : categoryLabel(product.categories?.[0]) || cat

    const { error } = await sb
      .from('products')
      .update({
        cat,
        category_label,
        ...(isPack ? { tag: 'PACK' } : {}),
      })
      .eq('id', id)
    if (error) {
      console.warn(`Skip ${id}:`, error.message)
      continue
    }
    updated += 1
  }
  console.log(`Updated category for ${updated} products.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})