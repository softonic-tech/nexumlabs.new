import { CATEGORY_LABELS } from '../data/catalogue'
import { skuId } from './catalogue'
import { hasResolvableProductImage } from './product-image-guard'
import { productImageUrl } from './product-images'
import { normalizeProductCategorySlug } from './product-category-slugs'
import { isSupabaseConfigured, supabasePublic } from './supabase'

function productMetaFromRow(product) {
  if (!product) return null
  return {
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
    composition: Array.isArray(product.composition) ? product.composition : [],
  }
}

function htmlFromProduct(product) {
  const story = String(product.story || '').trim()
  if (story.includes('<')) return story
  const description = String(product.description || product.sub || '').trim()
  if (description) {
    return `<p>${escapeHtml(description).replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br />')}</p>`
  }
  if (story) {
    return `<p>${escapeHtml(story).replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br />')}</p>`
  }
  return ''
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function mapDbVariantsToSkus(product, variants) {
  const category =
    product.cat === 'bundles' || product.tag === 'PACK'
      ? 'bundles'
      : normalizeProductCategorySlug(product.cat)
  const isPack = product.tag === 'PACK' || product.cat === 'bundles'
  const isLab = category === 'lab'
  const htmlDescription = htmlFromProduct(product)
  const plainDescription =
    String(product.description || product.sub || '').trim() ||
    String(product.story || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

  return (variants || [])
    .filter((variant) => variant.active !== false)
    .filter((variant) => hasResolvableProductImage(variant.img))
    .map((variant) => {
      const size = variant.label || variant.variant_key
      const strength = String(size).replace(/\s+/g, '').toUpperCase()
      const stock = Number(variant.stock)
      const lowStock = Number.isFinite(stock) && stock > 0 && stock <= 15

      return {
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
        image: productImageUrl(variant.img) || '',
        kind: isPack ? 'PACK' : 'SIMPLE',
        bestseller: /best/i.test(product.tag || ''),
        lowStock,
        bundleEligible: !isLab && !isPack,
        stock: Number.isFinite(stock) ? stock : 100,
        sortOrder: product.sort_order ?? 0,
        variantSort: variant.sort_order ?? 0,
        hasCoa: Boolean(product.coa_url),
        productMeta: productMetaFromRow(product),
      }
    })
}

/** Full PDP payload from a Supabase product row (+ variants). */
export function mapDbProductDetail(product, variants) {
  if (!product) return null
  const skus = mapDbVariantsToSkus(product, variants)
  if (!skus.length) return null
  const first = skus[0]
  const meta = productMetaFromRow(product)

  return {
    slug: product.id,
    compound: product.name,
    description: first.description,
    htmlDescription: first.htmlDescription,
    image: first.image,
    category: first.category,
    categoryLabel: first.categoryLabel,
    hasCoa: Boolean(product.coa_url),
    kind: first.kind,
    variants: skus,
    productMeta: meta,
  }
}

export async function fetchSupabaseProductDetail(slug) {
  if (!slug) return null
  if (!isSupabaseConfigured || !supabasePublic) return null

  const [{ data: product, error: pErr }, { data: variants, error: vErr }] =
    await Promise.all([
      supabasePublic
        .from('products')
        .select('*')
        .eq('id', slug)
        .eq('active', true)
        .maybeSingle(),
      supabasePublic
        .from('product_variants')
        .select('*')
        .eq('product_id', slug)
        .eq('active', true)
        .order('sort_order', { ascending: true }),
    ])

  if (pErr || vErr || !product) return null
  return mapDbProductDetail(product, variants || [])
}