import { describe, expect, it } from 'vitest'
import { groupMinUnitPrice, pickRecommendedGroups } from './recommended-products'

describe('pickRecommendedGroups', () => {
  const groups = [
    { slug: 'a', dbId: 'a', category: 'glp', bestseller: true, compound: 'A', variants: [{ price: 10 }], sortOrder: 1 },
    { slug: 'b', dbId: 'b', category: 'glp', bestseller: false, compound: 'B', variants: [{ price: 20 }], sortOrder: 2 },
    { slug: 'c', dbId: 'c', category: 'recovery', bestseller: true, compound: 'C', variants: [{ price: 30 }], sortOrder: 0 },
  ]

  it('excludes current product and prefers same category', () => {
    const picked = pickRecommendedGroups(groups, { slug: 'a', category: 'glp' }, 2)
    expect(picked.map((g) => g.slug)).toEqual(['b', 'c'])
  })

  it('returns at most limit items', () => {
    const picked = pickRecommendedGroups(groups, { slug: 'x', category: 'glp' }, 1)
    expect(picked).toHaveLength(1)
  })
})

describe('groupMinUnitPrice', () => {
  it('returns minimum variant price', () => {
    expect(
      groupMinUnitPrice({
        variants: [{ price: 99 }, { price: 45 }],
      }),
    ).toBe(45)
  })
})