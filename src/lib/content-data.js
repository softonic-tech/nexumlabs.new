/**
 * FAQs + product copy — read-only from Supabase (faq_entry, product, product_translation).
 * No backend API required; uses the same publishable key as the catalogue.
 */
import { DEFAULT_LOCALE } from '../i18n/locales'
import { isSupabaseConfigured, supabasePublic } from './supabase'

const FAQ_LOCALES = new Set(['en', 'es', 'fr', 'nl'])

export function normalizeContentLocale(locale) {
  const raw = String(locale || DEFAULT_LOCALE)
    .trim()
    .toLowerCase()
  return FAQ_LOCALES.has(raw) ? raw : DEFAULT_LOCALE
}

function mapFaqRows(rows) {
  return (rows || []).map((row) => ({
    question: row.question,
    answer: row.answer,
    sortOrder: row.sortOrder ?? 0,
  }))
}

async function resolveProductUuid(slug) {
  if (!slug || !supabasePublic) return null
  const { data, error } = await supabasePublic
    .from('product')
    .select('id')
    .eq('slug', slug)
    .maybeSingle()
  if (error) {
    console.warn('product slug lookup failed:', error.message)
    return null
  }
  if (data?.id) return data.id
  const { data: byId, error: idErr } = await supabasePublic
    .from('product')
    .select('id')
    .eq('id', slug)
    .maybeSingle()
  if (idErr) {
    console.warn('product id lookup failed:', idErr.message)
    return null
  }
  return byId?.id ?? null
}

export async function fetchFaqByScopeFromSupabase(scope, locale) {
  if (!scope || !isSupabaseConfigured || !supabasePublic) return []
  const loc = normalizeContentLocale(locale)
  const { data, error } = await supabasePublic
    .from('faq_entry')
    .select('sortOrder, question, answer')
    .eq('scope', scope)
    .eq('locale', loc)
    .is('productId', null)
    .order('sortOrder', { ascending: true })

  if (error) {
    console.warn('faq_entry query failed:', error.message)
    return []
  }
  return mapFaqRows(data)
}

export async function fetchProductFaqsFromSupabase(productSlug, locale) {
  if (!productSlug || !isSupabaseConfigured || !supabasePublic) return []
  const loc = normalizeContentLocale(locale)
  const productId = await resolveProductUuid(productSlug)

  let productRows = []
  if (productId) {
    const { data, error } = await supabasePublic
      .from('faq_entry')
      .select('sortOrder, question, answer')
      .eq('productId', productId)
      .eq('locale', loc)
      .order('sortOrder', { ascending: true })
    if (error) {
      console.warn('product faq_entry query failed:', error.message)
    } else {
      productRows = mapFaqRows(data)
    }
  }

  const shared = await fetchFaqByScopeFromSupabase('product.faqItems', loc)
  return [...productRows, ...shared]
}

function pickTranslationDescription(rows, locale) {
  if (!Array.isArray(rows) || !rows.length) return ''
  const loc = normalizeContentLocale(locale)
  const byLocale = new Map(rows.map((row) => [row.locale, row.description]))
  const order = [...new Set([loc, DEFAULT_LOCALE, 'en', 'es', 'nl'])]
  for (const code of order) {
    const html = byLocale.get(code)
    if (typeof html === 'string' && html.trim()) return html.trim()
  }
  const first = rows.find((row) => typeof row.description === 'string' && row.description.trim())
  return first?.description?.trim() ?? ''
}

export async function fetchProductDescriptionFromSupabase(productSlug, locale) {
  if (!productSlug || !isSupabaseConfigured || !supabasePublic) return ''
  const productId = await resolveProductUuid(productSlug)
  if (!productId) return ''

  const { data, error } = await supabasePublic
    .from('product_translation')
    .select('locale, description')
    .eq('productId', productId)

  if (error) {
    console.warn('product_translation query failed:', error.message)
    return ''
  }
  return pickTranslationDescription(data, locale)
}