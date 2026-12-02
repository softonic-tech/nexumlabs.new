/**
 * Seed paid/fulfilling orders (no shipments) for address-edit + bulk label testing.
 * Attaches real InPost service points via the local shipping API.
 *
 *   Backend must be running on :4000
 *   node admin/scripts/seed-test-orders.mjs
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '../..')
const API = (process.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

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

loadEnvFile(join(root, 'backend/.env'))
loadEnvFile(join(root, '.env'))
loadEnvFile(join(root, 'admin/.env'))

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const key =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  ''

if (!url || !key) {
  console.error('Missing SUPABASE_URL and SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const pointCache = new Map()

async function findServicePoint({ country, city, postcode }) {
  const cacheKey = `${country}:${postcode}:${city}`
  if (pointCache.has(cacheKey)) return pointCache.get(cacheKey)

  const response = await fetch(`${API}/api/shipping/service-points`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rateId: 'pickup',
      countryCode: country,
      postalCode: postcode,
      city,
    }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || `Service-point search failed for ${postcode}`)
  }
  const point = (payload.points || [])[0] || null
  if (!point) {
    throw new Error(`No InPost pickup near ${city} ${postcode}. Check Sendcloud carriers.`)
  }
  pointCache.set(cacheKey, point)
  return point
}

function shipping({ country, city, postcode, line1, houseNumber, method = 'pickup', point }) {
  const option =
    method === 'ups'
      ? 'ups:standard/service_point'
      : country === 'ES'
        ? 'inpost_es:service_point,national_c2c'
        : 'inpost_es:service_point,international_c2c'
  const street = [point.street, point.houseNumber].filter(Boolean).join(' ')
  return {
    line1,
    address: line1,
    line2: '',
    houseNumber,
    suburb: city,
    city,
    postcode,
    country,
    countryCode: country,
    method,
    methodLabel: method === 'ups' ? 'UPS pickup point' : 'InPost pickup point',
    shippingOptionCode: option,
    carrierCode: point.carrierCode || (method === 'ups' ? 'ups' : 'inpost_es'),
    servicePointId: String(point.id),
    servicePointName: point.name || 'Pickup point',
    servicePointAddress: [street, point.postalCode, point.city].filter(Boolean).join(', '),
    servicePointCarrierId: point.carrierServicePointId || null,
  }
}

const SEED_PREFIX = 'NX-SEED-'

const orderDefs = [
  {
    id: `${SEED_PREFIX}EDIT-01`,
    status: 'Payment received',
    customer_name: 'Address Edit One',
    customer_email: 'seed.edit.01@nexumlabs.eu',
    customer_phone: '+34600111001',
    place: { country: 'ES', city: 'Madrid', postcode: '28001', line1: 'Calle de Alcala', houseNumber: '10' },
    total: 89.9,
    note: 'Use this order to test Edit address (no label yet).',
  },
  {
    id: `${SEED_PREFIX}EDIT-02`,
    status: 'Processing',
    customer_name: 'Address Edit Two',
    customer_email: 'seed.edit.02@nexumlabs.eu',
    customer_phone: '+34600111002',
    place: { country: 'ES', city: 'Barcelona', postcode: '08001', line1: 'Carrer de Ferran', houseNumber: '22' },
    total: 124.5,
    note: 'Fulfilling — edit address then generate a label.',
  },
  {
    id: `${SEED_PREFIX}BULK-01`,
    status: 'Payment received',
    customer_name: 'Bulk Label One',
    customer_email: 'seed.bulk.01@nexumlabs.eu',
    customer_phone: '+34600111003',
    place: { country: 'ES', city: 'Valencia', postcode: '46001', line1: 'Calle de Colon', houseNumber: '5' },
    total: 67.0,
  },
  {
    id: `${SEED_PREFIX}BULK-02`,
    status: 'Payment received',
    customer_name: 'Bulk Label Two',
    customer_email: 'seed.bulk.02@nexumlabs.eu',
    customer_phone: '+34600111004',
    place: { country: 'ES', city: 'Sevilla', postcode: '41001', line1: 'Calle Sierpes', houseNumber: '14' },
    total: 102.25,
  },
  {
    id: `${SEED_PREFIX}BULK-03`,
    status: 'Processing',
    customer_name: 'Bulk Label Three',
    customer_email: 'seed.bulk.03@nexumlabs.eu',
    customer_phone: '+34600111005',
    place: { country: 'ES', city: 'Malaga', postcode: '29001', line1: 'Calle Larios', houseNumber: '8' },
    total: 55.4,
  },
  {
    id: `${SEED_PREFIX}SKIP-01`,
    status: 'Awaiting payment',
    customer_name: 'Bulk Skip Unpaid',
    customer_email: 'seed.skip.01@nexumlabs.eu',
    customer_phone: '+34600111006',
    place: { country: 'ES', city: 'Madrid', postcode: '28013', line1: 'Gran Via', houseNumber: '1' },
    total: 40.0,
    note: 'Should be skipped as NOT_PAID in bulk generate.',
  },
]

async function main() {
  const health = await fetch(`${API}/health`).catch(() => null)
  if (!health?.ok) {
    throw new Error(`Backend not reachable at ${API}. Start it with npm run dev in backend/.`)
  }

  const ids = orderDefs.map((o) => o.id)
  await supabase.from('order_items').delete().in('order_id', ids)
  await supabase.from('shipments').delete().in('order_id', ids)
  await supabase.from('orders').delete().in('id', ids)

  for (const def of orderDefs) {
    const point = await findServicePoint(def.place)
    const ship = shipping({ ...def.place, point })
    const subtotal = Number((def.total - 8.95).toFixed(2))
    const row = {
      id: def.id,
      status: def.status,
      payment_method: 'stripe',
      customer_email: def.customer_email,
      customer_name: def.customer_name,
      customer_phone: def.customer_phone,
      shipping: ship,
      subtotal,
      shipping_fee: 8.95,
      discount: 0,
      total: def.total,
      points_earned: Math.floor(subtotal * 2),
      notes: '',
      admin_notes: def.note || 'Seeded for admin testing',
    }
    const { error } = await supabase.from('orders').upsert(row)
    if (error) throw new Error(`${def.id}: ${error.message}`)

    const { error: itemErr } = await supabase.from('order_items').insert({
      order_id: def.id,
      product_id: 'seed-peptide',
      name: 'Seed test peptide',
      variant_label: '10 mg',
      qty: 1,
      price: subtotal,
      img: '',
    })
    if (itemErr) throw new Error(`${def.id} item: ${itemErr.message}`)
    console.log(`✓ ${def.id} · ${def.status} · pickup ${point.name} (${point.id})`)
  }

  console.log('\nReady to test:')
  console.log('  Edit address → NX-SEED-EDIT-01, NX-SEED-EDIT-02')
  console.log('  Bulk labels  → select NX-SEED-BULK-01..03 (+ optional SKIP-01 to see NOT_PAID)')
}

main().catch((err) => {
  console.error(err.message || err)
  process.exit(1)
})
