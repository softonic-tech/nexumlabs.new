/** Legacy Tiger `products.cat` values → Nexum category slugs. */
const LEGACY_CAT_TO_SLUG = {
  metabolic: 'metabolico',
  glp: 'metabolico',
  recovery: 'essentials',
  longevity: 'longevidad',
  cognitive: 'nootropicos',
  skin: 'cienciadelapiel',
  bundles: 'bundles',
  lab: 'lab',
}

export function normalizeProductCategorySlug(cat) {
  if (!cat || typeof cat !== 'string') return 'essentials'
  const key = cat.trim()
  if (LEGACY_CAT_TO_SLUG[key]) return LEGACY_CAT_TO_SLUG[key]
  return key
}

/** Categories that mean “show entire catalogue” (Nexum `todo` + our `all`). */
export function isAllCategoriesFilter(slug) {
  return slug === 'all' || slug === 'todo'
}