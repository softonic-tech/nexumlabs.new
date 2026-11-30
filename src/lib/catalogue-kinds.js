/** Pack / bundle products (multi-peptide kits) — not shown on the main peptide grid. */
export function isBundleProduct(product) {
  if (!product) return false
  if (product.kind === 'PACK') return true
  if (product.category === 'bundles') return true
  if (product.tag === 'PACK') return true
  return false
}

export function isSimpleProduct(product) {
  return !isBundleProduct(product)
}