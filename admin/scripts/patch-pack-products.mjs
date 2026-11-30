/**
 * Mark PACK products in Tiger `products` without a full re-seed.
 *   node admin/scripts/patch-pack-products.mjs
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const NEXUM_API = (process.env.VITE_NEXUM_API_URL || 'https://api.nexumlabs.eu').replace(/\/$/, '')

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

async function fetchPackSlugs() {
  const slugs = []
  let cursor
  for (let page = 0; page < 50; page += 1) {
    const u = new URL(`${NEXUM_API}/v1/products`)
    u.searchParams.set('limit', '100')
    u.searchParams.set('sort', 'manual')
    u.searchParams.set('locale', 'en')
    u.searchParams.set('kind', 'PACK')
    if (cursor) u.searchParams.set('cursor', cursor)
    const res = await fetch(u)
    if (!res.ok) throw new Error(`Nexum API ${res.status}`)
    const body = await res.json()
    for (const p of body.items || []) {
      if (p.listed !== false && p.slug) slugs.push(p.slug.slice(0, 64))
    }
    if (!body.hasMore || !body.nextCursor) break
    cursor = body.nextCursor
  }
  return slugs
}

async function main() {
  const packSlugs = await fetchPackSlugs()
  console.log(`PACK products from API: ${packSlugs.length}`)
  if (!packSlugs.length) return

  const { data: rows, error: readErr } = await sb.from('products').select('id').in('id', packSlugs)
  if (readErr) throw readErr

  const ids = (rows || []).map((r) => r.id)
  console.log(`Matching rows in Supabase: ${ids.length}`)

  const { error: updErr } = await sb
    .from('products')
    .update({ cat: 'bundles', tag: 'PACK' })
    .in('id', ids)
  if (updErr) throw updErr

  console.log('Updated cat=bundles, tag=PACK for pack products.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})