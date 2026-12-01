/** Local product PNGs are not shipped; use the shared hero placeholder. */
const img = () => '/hero-banner.jpg'

export const CATEGORIES = [
  { value: 'glp', label: 'GLP Research' },
  { value: 'recovery', label: 'Recovery' },
  { value: 'longevity', label: 'Longevity' },
  { value: 'cognitive', label: 'Cognitive' },
  { value: 'skin', label: 'Skin Care' },
  { value: 'lab', label: 'Lab Supplies' },
]

export const CATEGORY_LABELS = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label]),
)

/**
 * One entry per sellable vial. `id` doubles as the anchor target used by the
 * Shop anchors use `dbId` (e.g. /#semax) so links stay stable across
 * static fallback and live Supabase catalogue SKUs.
 * `bundleEligible` is false for consumables that should not earn stack tiers.
 * `dbId` / `variantKey` map to Supabase `products` + `product_variants`.
 */
export const PRODUCTS = [
  {
    id: 'product-1',
    dbId: 'rt',
    variantKey: '10mg',
    compound: 'RT',
    size: '10 mg',
    name: 'RT 10mg',
    category: 'glp',
    price: 135,
    strength: '10MG',
    description: 'GLP-axis research peptide for metabolic pathway studies.',
    image: img('rt-10mg.png'),
    bestseller: true,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-1b',
    dbId: 'rt',
    variantKey: '20mg',
    compound: 'RT',
    size: '20 mg',
    name: 'RT 20mg',
    category: 'glp',
    price: 208,
    strength: '20MG',
    description: 'Higher-strength RT for advanced metabolic research protocols.',
    image: img('rt-20mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-2',
    dbId: 'tesa',
    variantKey: '10mg',
    compound: 'Tesa',
    size: '10 mg',
    name: 'Tesa 10mg',
    category: 'recovery',
    price: 130,
    strength: '10MG',
    description: 'Growth-hormone releasing hormone analogue for recovery research.',
    image: img('tesa-10mg.png'),
    bestseller: true,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-2b',
    dbId: 'tesa',
    variantKey: '20mg',
    compound: 'Tesa',
    size: '20 mg',
    name: 'Tesa 20mg',
    category: 'recovery',
    price: 210,
    strength: '20MG',
    description: 'Higher-strength Tesa for extended GH-axis research.',
    image: img('tesa-20mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-3',
    dbId: 'ghk-cu',
    variantKey: '50mg',
    compound: 'GHK-Cu',
    size: '50 mg',
    name: 'GHK-Cu 50mg',
    category: 'skin',
    price: 70,
    strength: '50MG',
    description: 'Copper peptide for skin and tissue research applications.',
    image: img('ghk-cu-50mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-4',
    dbId: 'bpc-157',
    variantKey: '10mg',
    compound: 'BPC-157',
    size: '10 mg',
    name: 'BPC-157 10mg',
    category: 'recovery',
    price: 80,
    strength: '10MG',
    description: 'Body protection compound for tissue-repair research.',
    image: img('bpc-157-10mg.png'),
    bestseller: true,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-5',
    dbId: 'tb-500',
    variantKey: '10mg',
    compound: 'TB-500',
    size: '10 mg',
    name: 'TB-500 10mg',
    category: 'recovery',
    price: 115,
    strength: '10MG',
    description: 'Thymosin beta-4 fragment for recovery and mobility research.',
    image: img('tb-500-10mg.png'),
    bestseller: false,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-6',
    dbId: 'semax',
    variantKey: '10mg',
    compound: 'Semax',
    size: '10 mg',
    name: 'Semax 10mg',
    category: 'cognitive',
    price: 55,
    strength: '10MG',
    description: 'Heptapeptide for cognitive and neuroregulatory research.',
    image: img('semax-10mg.png'),
    bestseller: true,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-7',
    dbId: 'mots-c',
    variantKey: '10mg',
    compound: 'MOTS-C',
    size: '10 mg',
    name: 'MOTS-C 10mg',
    category: 'longevity',
    price: 80,
    strength: '10MG',
    description: 'Mitochondrial-derived peptide. Cellular energy research.',
    image: img('mots-c-10mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-7b',
    dbId: 'mots-c',
    variantKey: '20mg',
    compound: 'MOTS-C',
    size: '20 mg',
    name: 'MOTS-C 20mg',
    category: 'longevity',
    price: 130,
    strength: '20MG',
    description: 'Higher-strength MOTS-C for longevity pathway research.',
    image: img('mots-c-20mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-7c',
    dbId: 'mots-c',
    variantKey: '40mg',
    compound: 'MOTS-C',
    size: '40 mg',
    name: 'MOTS-C 40mg',
    category: 'longevity',
    price: 145,
    strength: '40MG',
    description: 'High-load MOTS-C vial for extended cellular energy studies.',
    image: img('mots-c-40mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-8',
    dbId: 'cjc-ipa',
    variantKey: '10mg',
    compound: 'CJC + IPA · No DAC',
    size: '10 mg',
    name: 'CJC + IPA · No DAC 10mg',
    category: 'recovery',
    price: 115,
    strength: '10MG',
    description: 'GHRH analogue stack (No DAC) for short-acting GH-axis research.',
    image: img('cjc-ipa-10mg.png'),
    bestseller: true,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-9',
    dbId: 'mt-2',
    variantKey: '10mg',
    compound: 'MT-2',
    size: '10 mg',
    name: 'MT-2 10mg',
    category: 'skin',
    price: 65,
    strength: '10MG',
    description: 'Melanocortin receptor agonist research peptide.',
    image: img('mt-2-10mg.png'),
    bestseller: false,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-10',
    dbId: 'mt-1',
    variantKey: '10mg',
    compound: 'MT-1',
    size: '10 mg',
    name: 'MT-1 10mg',
    category: 'skin',
    price: 65,
    strength: '10MG',
    description: 'Alpha-MSH analogue for melanocortin pathway research.',
    image: img('mt-1-10mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-11',
    dbId: 'tirzepatide',
    variantKey: '10mg',
    compound: 'Tirzepatide',
    size: '10 mg',
    name: 'Tirzepatide 10mg',
    category: 'glp',
    price: 120,
    strength: '10MG',
    description: 'Dual GIP/GLP-1 receptor agonist for metabolic research.',
    image: img('tirzepatide-10mg.png'),
    bestseller: true,
    lowStock: true,
    bundleEligible: true,
  },
  {
    id: 'product-11b',
    dbId: 'tirzepatide',
    variantKey: '20mg',
    compound: 'Tirzepatide',
    size: '20 mg',
    name: 'Tirzepatide 20mg',
    category: 'glp',
    price: 168,
    strength: '20MG',
    description: 'Higher-strength Tirzepatide for advanced GLP research.',
    image: img('tirzepatide-20mg.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: true,
  },
  {
    id: 'product-12a',
    dbId: 'bac-water',
    variantKey: '3ml',
    compound: 'Bacteriostatic water',
    size: '3 ml',
    name: 'Bacteriostatic water 3 ml',
    category: 'lab',
    price: 3.99,
    strength: '3ML',
    description: 'Sterile bacteriostatic water for laboratory reconstitution.',
    image: img('bac-water-10ml.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: false,
  },
  {
    id: 'product-12',
    dbId: 'bac-water',
    variantKey: '10ml',
    compound: 'Bacteriostatic water',
    size: '10 ml',
    name: 'Bacteriostatic water 10 ml',
    category: 'lab',
    price: 8.45,
    strength: '10ML',
    description: 'Sterile bacteriostatic water for laboratory reconstitution.',
    image: img('bac-water-10ml.png'),
    bestseller: false,
    lowStock: false,
    bundleEligible: false,
  },
]

export const PRODUCTS_BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]))

export const BAC_WATER_ID = 'product-12'

export function findProduct(id) {
  return PRODUCTS_BY_ID[id] || null
}

/** Keep catalogue order; collapse same-compound SKUs into one shop card. */
export function groupProducts(list = PRODUCTS) {
  const groups = []
  const index = new Map()
  for (const product of list) {
    const groupKey = product.slug || product.dbId || product.id || product.compound
    const existing = index.get(groupKey)
    if (existing) {
      existing.variants.push(product)
      if (product.bestseller) existing.bestseller = true
      if (!existing.htmlDescription && product.htmlDescription) {
        existing.htmlDescription = product.htmlDescription
      }
      if (!existing.productMeta && product.productMeta) {
        existing.productMeta = product.productMeta
      }
      if (!existing.hasCoa && product.hasCoa) existing.hasCoa = true
    } else {
      const group = {
        compound: product.compound,
        dbId: product.dbId || product.id,
        slug: product.slug || product.dbId || product.id,
        category: product.category,
        categoryLabel: product.categoryLabel,
        description: product.description,
        htmlDescription: product.htmlDescription || '',
        productMeta: product.productMeta || null,
        hasCoa: Boolean(product.hasCoa),
        image: product.image,
        bestseller: Boolean(product.bestseller),
        bundleEligible: product.bundleEligible,
        sortOrder: product.sortOrder ?? 0,
        variants: [product],
      }
      index.set(groupKey, group)
      groups.push(group)
    }
  }
  groups.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  return groups
}
