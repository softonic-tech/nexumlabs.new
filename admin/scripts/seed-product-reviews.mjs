/**
 * Seed natural-looking storefront reviews (2–3 per active product, multiple reviewers).
 * Safe to re-run: upserts on (product_id, user_id).
 *
 *   npm run seed:reviews
 *   node admin/scripts/seed-product-reviews.mjs --remove
 */
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'crypto'
import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

function loadEnvFile(path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (!m || process.env[m[1]]) continue
    process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
}

loadEnvFile(join(root, 'admin/.env'))
loadEnvFile(join(root, '.env'))

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || ''

if (!url || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL and SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const REVIEWERS = [
  { email: 'seed.reviewer1@nexumlabs.invalid', name: 'Marco R.' },
  { email: 'seed.reviewer2@nexumlabs.invalid', name: 'Elena V.' },
  { email: 'seed.reviewer3@nexumlabs.invalid', name: 'Lukas B.' },
  { email: 'seed.reviewer4@nexumlabs.invalid', name: 'Sophie L.' },
  { email: 'seed.reviewer5@nexumlabs.invalid', name: 'Pieter K.' },
  { email: 'seed.reviewer6@nexumlabs.invalid', name: 'Ana G.' },
  { email: 'seed.reviewer7@nexumlabs.invalid', name: 'Thomas W.' },
  { email: 'seed.reviewer8@nexumlabs.invalid', name: 'Claire D.' },
  { email: 'seed.reviewer9@nexumlabs.invalid', name: 'Jonas K.' },
  { email: 'seed.reviewer10@nexumlabs.invalid', name: 'Inès M.' },
  { email: 'seed.reviewer11@nexumlabs.invalid', name: 'Matteo F.' },
  { email: 'seed.reviewer12@nexumlabs.invalid', name: 'Sara P.' },
  { email: 'seed.reviewer13@nexumlabs.invalid', name: 'Daan V.' },
  { email: 'seed.reviewer14@nexumlabs.invalid', name: 'Lea S.' },
  { email: 'seed.reviewer15@nexumlabs.invalid', name: 'Hugo B.' },
]

/** @param {string} key */
function hashSeed(key) {
  const buf = createHash('sha256').update(key).digest()
  return buf.readUInt32BE(0)
}

/**
 * @param {string} productName
 * @param {number} variant
 */
const REVIEW_SNIPPETS = {
  fr: [
    'Livraison UE rapide.',
    'Bien emballé, aucun problème.',
    'Conforme à la fiche produit.',
    'Expédition rapide, suivi fiable.',
    'Bien scellé, lot conforme au COA.',
    'Je recommande.',
    'Paiement simple, reçu en quatre jours.',
    'Suivi du colis très précis.',
    'Étiquetage soigné.',
    'Reçu dans les délais.',
    'Emballage discret.',
    'Excellent rapport qualité.',
    'Très satisfait de la qualité.',
    'Rien à redire.',
    'Fournisseur sérieux.',
    'Flacon impeccable, pack froid encore frais à réception.',
    'Facile de recommander.',
    'Bonne communication.',
    'Service professionnel.',
    'Un peu plus long que prévu mais tout était en ordre.',
  ],
  en: [
    'Fast EU delivery.',
    'Well packed. No issues.',
    'Exactly as listed.',
    'Quick dispatch and tracking was accurate.',
    'Sealed tight, lot code matched the COA.',
    'Would order again.',
    'Smooth checkout, arrived in four days.',
    'Tracking was spot on.',
    'Clean label.',
    'Arrived on time.',
    'Discreet packaging.',
    'Five stars from us.',
    'Happy with quality.',
    'No complaints.',
    'Solid supplier.',
    'Vial looked great, cold pack still cool on arrival.',
    'Easy to reorder.',
    'Good comms.',
    'Professional service.',
    'Took a bit longer than expected but everything was in order.',
  ],
  es: [
    'Entrega rápida en la UE.',
    'Bien empaquetado, sin problemas.',
    'Tal como se describe.',
    'Envío rápido y seguimiento fiable.',
    'Bien sellado, lote conforme al COA.',
    'Volvería a pedir.',
    'Pago fácil, llegó en cuatro días.',
    'Seguimiento muy preciso.',
    'Etiquetado cuidado.',
    'Llegó a tiempo.',
    'Embalaje discreto.',
    'Excelente relación calidad-precio.',
    'Muy satisfecho con la calidad.',
    'Sin quejas.',
    'Proveedor serio.',
    'Vial impecable, pack frío aún fresco al llegar.',
    'Fácil volver a pedir.',
    'Buena comunicación.',
    'Servicio profesional.',
    'Tardó un poco más de lo esperado, pero todo correcto.',
  ],
  nl: [
    'Snelle EU-levering.',
    'Goed verpakt, geen problemen.',
    'Zoals beschreven.',
    'Snelle verzending, tracking klopte.',
    'Goed verzegeld, lot volgens COA.',
    'Zou opnieuw bestellen.',
    'Makkelijk afrekenen, binnen vier dagen binnen.',
    'Tracking was spot-on.',
    'Nette labeling.',
    'Op tijd geleverd.',
    'Discrete verpakking.',
    'Uitstekende prijs-kwaliteit.',
    'Zeer tevreden over de kwaliteit.',
    'Geen klachten.',
    'Betrouwbare leverancier.',
    'Flesje perfect, koelpak nog koel bij aankomst.',
    'Makkelijk opnieuw bestellen.',
    'Goede communicatie.',
    'Professionele service.',
    'Duurde iets langer dan verwacht, maar alles in orde.',
  ],
}

function reviewBodies(_productName, variant) {
  const i = variant % REVIEW_SNIPPETS.fr.length
  return {
    fr: REVIEW_SNIPPETS.fr[i],
    en: REVIEW_SNIPPETS.en[i],
    es: REVIEW_SNIPPETS.es[i],
    nl: REVIEW_SNIPPETS.nl[i],
  }
}

function ratingFor() {
  return 5
}

function daysAgoFor(productId, slot) {
  const base = 5 + (hashSeed(`${productId}:days:${slot}`) % 110)
  return base
}

async function findUserByEmail(email) {
  let page = 1
  while (page <= 20) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 100,
    })
    if (error) throw error
    const found = data.users.find((u) => u.email === email)
    if (found) return found
    if (data.users.length < 100) break
    page += 1
  }
  return null
}

async function ensureReviewer({ email, name }) {
  const existing = await findUserByEmail(email)
  if (existing) {
    await supabase.from('profiles').upsert({
      id: existing.id,
      email,
      full_name: name,
    })
    return { id: existing.id, name }
  }
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: `${crypto.randomUUID()}Aa1!`,
    email_confirm: true,
    user_metadata: { full_name: name, seeded_review_user: true },
  })
  if (error) throw error
  await supabase.from('profiles').upsert({
    id: data.user.id,
    email,
    full_name: name,
  })
  return { id: data.user.id, name }
}

if (process.argv.includes('--remove')) {
  for (const { email } of REVIEWERS) {
    const user = await findUserByEmail(email)
    if (!user) {
      console.log(`skip (missing): ${email}`)
      continue
    }
    const { error } = await supabase.auth.admin.deleteUser(user.id)
    if (error) console.error(`✗ ${email}: ${error.message}`)
    else console.log(`✓ removed ${email} (+ their reviews)`)
  }
  console.log('Done.')
  process.exit(0)
}

const reviewers = []
for (const seed of REVIEWERS) {
  const user = await ensureReviewer(seed)
  reviewers.push(user)
}

const { data: products, error: productError } = await supabase
  .from('products')
  .select('id, name, sort_order')
  .eq('active', true)
  .order('sort_order', { ascending: true })

if (productError) throw productError
if (!products?.length) {
  console.log('No active products.')
  process.exit(0)
}

/** @param {string} productId @param {number} count */
function pickReviewers(productId, count) {
  const picked = []
  const used = new Set()
  let attempt = 0
  while (picked.length < count && attempt < reviewers.length * 3) {
    const idx =
      (hashSeed(`${productId}:user:${picked.length}:${attempt}`) % reviewers.length)
    const candidate = reviewers[idx]
    if (!used.has(candidate.id)) {
      used.add(candidate.id)
      picked.push(candidate)
    }
    attempt += 1
  }
  return picked
}

let upserted = 0
for (const product of products) {
  const reviewCount = Math.min(12, 8 + (hashSeed(product.id) % 5))
  const slots = pickReviewers(product.id, reviewCount)
  for (let slot = 0; slot < slots.length; slot += 1) {
    const reviewer = slots[slot]
    const variant = hashSeed(`${product.id}:body:${slot}`)
    const rating = ratingFor(product.id, slot)
    const daysAgo = daysAgoFor(product.id, slot)
    const createdAt = new Date(
      Date.now() - daysAgo * 24 * 60 * 60 * 1000,
    ).toISOString()

    const bodyI18n = reviewBodies(product.name, variant)
    const { error } = await supabase.from('reviews').upsert(
      {
        product_id: product.id,
        user_id: reviewer.id,
        user_name: reviewer.name,
        rating,
        body: bodyI18n.fr,
        body_i18n: bodyI18n,
        order_id: null,
        created_at: createdAt,
      },
      { onConflict: 'product_id,user_id' },
    )

    if (error) console.error(`✗ ${product.id} slot ${slot}: ${error.message}`)
    else {
      upserted += 1
      console.log(`✓ ${product.name} (${product.id}): ${rating}★ — ${reviewer.name}`)
    }
  }
}

console.log(`Done. Upserted ${upserted} reviews across ${products.length} products.`)