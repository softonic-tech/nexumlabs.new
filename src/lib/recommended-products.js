/**
 * Pick product groups for PDP “recommended” rail (same category first, then bestsellers).
 */
export function pickRecommendedGroups(groups, { slug, category }, limit = 4) {
  const currentKey = slug ?? ''
  const others = groups.filter((g) => {
    const key = g.slug || g.dbId || ''
    return key && key !== currentKey && slug !== g.dbId
  })

  const score = (a, b) =>
    Number(b.bestseller) - Number(a.bestseller) ||
    (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
    a.compound.localeCompare(b.compound)

  const sameCategory = category
    ? others.filter((g) => g.category === category).sort(score)
    : []
  const otherCategories = others
    .filter((g) => !category || g.category !== category)
    .sort(score)

  const merged = [...sameCategory, ...otherCategories]
  const seen = new Set()
  const picked = []

  for (const group of merged) {
    const id = group.slug || group.dbId
    if (!id || seen.has(id)) continue
    seen.add(id)
    picked.push(group)
    if (picked.length >= limit) break
  }

  return picked
}

export function groupMinUnitPrice(group) {
  if (!group?.variants?.length) return 0
  return Math.min(...group.variants.map((v) => Number(v.price) || 0))
}