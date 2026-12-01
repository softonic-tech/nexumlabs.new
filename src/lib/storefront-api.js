/**
 * Storefront content — Supabase read-only (no Node/Nest hop).
 */
import {
  fetchFaqByScopeFromSupabase,
  fetchProductDescriptionFromSupabase,
  fetchProductFaqsFromSupabase,
} from './content-data.js'

export const FAQ_SCOPES = {
  page: 'faq.items',
  home: 'home.faqItems',
  productShared: 'product.faqItems',
  legit: 'legit.faq',
  readCoa: 'guides.readCoa.faq',
  verifySupplier: 'guides.verifySupplier.faq',
}

/** @returns {Promise<Array<{ question: string, answer: string }>>} */
export function fetchFaqByScope(scope, locale) {
  return fetchFaqByScopeFromSupabase(scope, locale)
}

export function fetchProductFaqs(productSlug, locale) {
  return fetchProductFaqsFromSupabase(productSlug, locale)
}

export function fetchProductDescriptionHtml(productSlug, locale) {
  return fetchProductDescriptionFromSupabase(productSlug, locale)
}