/**
 * Mirror a Vite admin catalogue row (`products` + `product_variants`) into Nest
 * Prisma tables so nexumlabs.eu can list/sell it.
 *
 * Idempotent on product.slug === vite products.id (when deletedAt IS NULL).
 */

import { randomUUID } from 'node:crypto'
import { env } from '../config/env.js'
import { logger } from '../lib/logger.js'
import { getSupabase } from '../lib/supabase.js'

const LOCALES = ['en', 'es', 'fr', 'nl']

function nowIso() {
  return new Date().toISOString()
}

function toMinor(amount) {
  return Math.round(Number(amount || 0) * 100)
}

function sizeLabel(raw) {
  const label = String(raw || '').trim()
  if (!label) return '—'
  if (/^\d+(\.\d+)?$/.test(label)) return `${label} mg`
  return label
}

function skuFor(productId, variantKey) {
  const base = `${productId}-${variantKey}`
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 40)
  return base || randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()
}

function nestKind(product) {
  if (product.tag === 'PACK' || product.cat === 'bundles') return 'PACK'
  return 'SIMPLE'
}

function nestStatus(product) {
  return product.active === false ? 'DRAFT' : 'ACTIVE'
}

function plainDescription(product) {
  const story = String(product.story || '').trim()
  const html = story.includes('<') ? story : ''
  const plain =
    String(product.description || product.sub || '').trim() ||
    story.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return { plain: plain || product.name || '', html: html || plain || product.name || '' }
}

export async function syncViteProductToNest(viteProductId) {
  if (env.NEST_ORDER_SYNC_ENABLED === false) {
    return { synced: false, reason: 'nest_sync_disabled' }
  }

  const supabase = getSupabase()
  if (!supabase) return { synced: false, reason: 'supabase_unavailable' }

  const id = String(viteProductId || '').trim()
  if (!id) return { synced: false, reason: 'missing_product_id' }

  const [{ data: product, error: pErr }, { data: variants, error: vErr }] = await Promise.all([
    supabase.from('products').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('product_variants')
      .select('*')
      .eq('product_id', id)
      .order('sort_order', { ascending: true }),
  ])

  if (pErr) throw pErr
  if (vErr) throw vErr
  if (!product) return { synced: false, reason: 'product_not_found' }

  const activeVariants = (variants || []).filter((v) => v.active !== false)
  if (!activeVariants.length) {
    return { synced: false, reason: 'no_active_variants' }
  }

  const { data: existing } = await supabase
    .from('product')
    .select('id,slug')
    .eq('slug', product.id)
    .is('deletedAt', null)
    .maybeSingle()

  const nestProductId = existing?.id || randomUUID()
  const ts = nowIso()
  const { plain, html } = plainDescription(product)

  const productRow = {
    id: nestProductId,
    slug: product.id,
    status: nestStatus(product),
    taxClass: 'ZERO_RATED',
    restrictedCountries: [],
    hygieneExempt: false,
    listed: product.active !== false,
    offerOnNewProducts: false,
    stackDiscountEnabled: nestKind(product) === 'SIMPLE',
    sortOrder: Number(product.sort_order) || 0,
    kind: nestKind(product),
    form: 'LYOPHILIZED',
    showCoa: Boolean(product.coa_url),
    updatedAt: ts,
  }

  if (!existing) {
    productRow.createdAt = ts
    const { error } = await supabase.from('product').insert(productRow)
    if (error) throw error
  } else {
    const { error } = await supabase.from('product').update(productRow).eq('id', nestProductId)
    if (error) throw error
  }

  for (const locale of LOCALES) {
    const translation = {
      productId: nestProductId,
      locale,
      name: product.name,
      shortDescription: plain.slice(0, 280),
      description: html,
    }
    const { data: existingTr } = await supabase
      .from('product_translation')
      .select('id')
      .eq('productId', nestProductId)
      .eq('locale', locale)
      .maybeSingle()

    if (existingTr?.id) {
      const { error } = await supabase
        .from('product_translation')
        .update(translation)
        .eq('id', existingTr.id)
      if (error) throw error
    } else {
      const { error } = await supabase.from('product_translation').insert({
        id: randomUUID(),
        ...translation,
      })
      if (error) throw error
    }
  }

  const { data: categories } = await supabase.from('category').select('id,slug').is('deletedAt', null)
  const catId = (categories || []).find((c) => c.slug === product.cat)?.id
  if (catId) {
    await supabase.from('product_category').delete().eq('productId', nestProductId)
    const { error: catErr } = await supabase.from('product_category').insert({
      productId: nestProductId,
      categoryId: catId,
      sortOrder: 0,
    })
    if (catErr) throw catErr
  }

  const imageUrl = String(activeVariants[0]?.img || '').trim()
  if (imageUrl) {
    await supabase.from('media_asset').delete().eq('productId', nestProductId)
    const { error: mediaErr } = await supabase.from('media_asset').insert({
      id: randomUUID(),
      productId: nestProductId,
      objectKey: `vite-sync/${nestProductId}/${activeVariants[0].variant_key || 'primary'}`,
      url: imageUrl,
      alt: { en: product.name, es: product.name },
      width: 1200,
      height: 1200,
      sortOrder: 0,
      createdAt: ts,
      variantId: null,
    })
    if (mediaErr) throw mediaErr
  }

  for (const variant of activeVariants) {
    const sku = skuFor(product.id, variant.variant_key)
    const label = sizeLabel(variant.label || variant.variant_key)
    const gross = toMinor(variant.price)
    const compareAt = Math.round(gross * 1.2)

    const { data: existingVar } = await supabase
      .from('product_variant')
      .select('id')
      .eq('productId', nestProductId)
      .eq('sku', sku)
      .is('deletedAt', null)
      .maybeSingle()

    const variantId = existingVar?.id || randomUUID()
    const variantRow = {
      id: variantId,
      productId: nestProductId,
      sku,
      name: { en: label, es: label },
      options: { size: label },
      currency: 'EUR',
      priceNet: gross,
      priceTax: 0,
      priceGross: gross,
      compareAtGross: compareAt,
      taxRateBps: 0,
      isActive: variant.active !== false,
      version: 1,
      updatedAt: ts,
      deletedAt: null,
    }

    if (!existingVar) {
      variantRow.createdAt = ts
      const { error } = await supabase.from('product_variant').insert(variantRow)
      if (error) throw error
    } else {
      const { error } = await supabase.from('product_variant').update(variantRow).eq('id', variantId)
      if (error) throw error
    }

    const { data: inv } = await supabase
      .from('inventory_item')
      .select('variantId')
      .eq('variantId', variantId)
      .maybeSingle()

    const invRow = {
      variantId,
      onHand: Number(variant.stock) || 0,
      reserved: 0,
      lowStockThreshold: 5,
      allowBackorder: false,
      version: 0,
      updatedAt: ts,
    }
    if (inv?.variantId) {
      const { error } = await supabase.from('inventory_item').update(invRow).eq('variantId', variantId)
      if (error) throw error
    } else {
      const { error } = await supabase.from('inventory_item').insert(invRow)
      if (error) throw error
    }

    await supabase.from('product_variant_price_tier').delete().eq('variantId', variantId)
    if (nestKind(product) === 'SIMPLE' && gross > 0) {
      const tiers = [
        { id: randomUUID(), variantId, minQuantity: 2, unitPriceGross: Math.round(gross * 0.95) },
        { id: randomUUID(), variantId, minQuantity: 3, unitPriceGross: Math.round(gross * 0.9) },
      ]
      const { error: tierErr } = await supabase.from('product_variant_price_tier').insert(tiers)
      if (tierErr) throw tierErr
    }
  }

  logger.info(
    { vite_product_id: product.id, nest_product_id: nestProductId, created: !existing },
    'nest product sync ok',
  )

  return {
    synced: true,
    nestProductId,
    slug: product.id,
    created: !existing,
  }
}

export async function syncViteProductToNestSafe(viteProductId) {
  try {
    return await syncViteProductToNest(viteProductId)
  } catch (err) {
    logger.error(
      { err: err?.message || String(err), vite_product_id: viteProductId },
      'nest product sync failed',
    )
    return { synced: false, reason: 'error', error: err?.message || String(err) }
  }
}
