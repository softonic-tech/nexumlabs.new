import {
  CATEGORIES,
  CATEGORY_LABELS,
  PRODUCTS as FALLBACK_PRODUCTS,
  groupProducts,
} from '../data/catalogue'
import { normalizeProductCategorySlug } from './product-category-slugs'
import { isSupabaseConfigured, supabase } from './supabase'

export function skuId(productId, variantKey) {
  return `${productId}::${variantKey}`
}

export function mapDbToSkus(products, variants) {
  const byProduct = new Map()
  for (const product of products || []) {
    if (product.active === false) continue
    byProduct.set(product.id, product)
  }

  const sorted = [...(variants || [])].sort(
    (a, b) => (a.sort_order || 0) - (b.sort_order || 0),
  )

  const skus = []
  for (const variant of sorted) {
    if (variant.active === false) continue
    const product = byProduct.get(variant.product_id)
    if (!product) continue

    const category =
      product.cat === 'bundles' || product.tag === 'PACK'
        ? 'bundles'
        : normalizeProductCategorySlug(product.cat)
    const size = variant.label || variant.variant_key
    const strength = String(size).replace(/\s+/g, '').toUpperCase()
    const isPack = product.tag === 'PACK' || product.cat === 'bundles'
    const isLab = category === 'lab'
    const stock = Number(variant.stock)
    const lowStock = Number.isFinite(stock) && stock > 0 && stock <= 15

    const story = String(product.story || '').trim()
    const htmlDescription = story.includes('<') ? story : ''
    const plainDescription =
      String(product.description || product.sub || '').trim() ||
      story.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

    skus.push({
      id: skuId(product.id, variant.variant_key),
      dbId: product.id,
      slug: product.id,
      variantKey: variant.variant_key,
      compound: product.name,
      size,
      name: `${product.name} ${size}`.trim(),
      category,
      categoryLabel: product.category_label || CATEGORY_LABELS[category] || '',
      price: Number(variant.price) || 0,
      strength,
      description: plainDescription,
      htmlDescription,
      image: variant.img || '',
      kind: isPack ? 'PACK' : 'SIMPLE',
      bestseller: /best/i.test(product.tag || ''),
      lowStock,
      bundleEligible: !isLab && !isPack,
      stock: Number.isFinite(stock) ? stock : 100,
      sortOrder: product.sort_order ?? 0,
      variantSort: variant.sort_order ?? 0,
      hasCoa: Boolean(product.coa_url),
      productMeta: {
        form: product.form || '',
        purity: product.purity || '',
        cas: product.cas || '',
        mw: product.mw || '',
        storageLyophilised: product.storage_lyophilised || '',
        storageReconstituted: product.storage_reconstituted || '',
        reconstitution: product.reconstitution || '',
        perks: Array.isArray(product.perks) ? product.perks.filter(Boolean) : [],
        researchFocus: Array.isArray(product.research_focus)
          ? product.research_focus.filter(Boolean)
          : [],
      },
    })
  }

  skus.sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder
    if (a.dbId !== b.dbId) return a.dbId.localeCompare(b.dbId)
    return a.variantSort - b.variantSort
  })

  return skus
}

/** Load the shop catalogue from Supabase (falls back to static demo data). */
export async function fetchLiveCatalogue() {
  if (!isSupabaseConfigured || !supabase) {
    return { products: FALLBACK_PRODUCTS, source: 'fallback' }
  }

  const [{ data: products, error: pErr }, { data: variants, error: vErr }] =
    await Promise.all([
      supabase
        .from('products')
        .select('*')
        .eq('active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('product_variants')
        .select('*')
        .eq('active', true)
        .order('sort_order', { ascending: true }),
    ])

  if (pErr || vErr) {
    const message = pErr?.message || vErr?.message || 'Catalogue fetch failed'
    console.error(message)
    return {
      products: FALLBACK_PRODUCTS,
      source: 'fallback',
      error: message,
    }
  }

  const skus = mapDbToSkus(products, variants)
  if (!skus.length) {
    return {
      products: FALLBACK_PRODUCTS,
      source: 'fallback',
      error: 'No active products in Supabase',
    }
  }

  const categories = buildCategoriesFromSkus(skus)

  return {
    products: skus,
    source: 'supabase',
    categories: categories.length ? categories : CATEGORIES,
    categoryLabels: Object.fromEntries(
      (categories.length ? categories : CATEGORIES).map((c) => [c.value, c.label]),
    ),
  }
}

function buildCategoriesFromSkus(skus) {
  const seen = new Map()
  for (const sku of skus) {
    if (!sku.category || sku.category === 'all') continue
    if (!seen.has(sku.category)) {
      seen.set(sku.category, sku.categoryLabel || sku.category)
    }
  }
  return [{ value: 'all', label: 'All' }, ...[...seen.entries()].map(([value, label]) => ({ value, label }))]
}

export { CATEGORIES, CATEGORY_LABELS, FALLBACK_PRODUCTS, groupProducts }