export function isBacWaterProduct(p) {
  return p?.dbId === 'bac-water' || p?.slug === 'bac-water'
}

export function parseMl(size) {
  const m = String(size || '').match(/(\d+(?:\.\d+)?)\s*ml/i)
  return m ? Number(m[1]) : Infinity
}

export function getBacWaterOptions(products, excludeProductId = null) {
  const rows = (products || []).filter(isBacWaterProduct)
  const seen = new Set()
  return rows
    .filter((p) => {
      if (seen.has(p.id)) return false
      seen.add(p.id)
      return p.id !== excludeProductId
    })
    .sort(
      (a, b) =>
        parseMl(a.size) - parseMl(b.size) || (Number(a.price) || 0) - (Number(b.price) || 0),
    )
}

export function defaultBacSelection(products, excludeProductId = null) {
  const options = getBacWaterOptions(products, excludeProductId)
  return options[0]?.id || 'none'
}

export function bacProductIds(products) {
  return new Set(getBacWaterOptions(products).map((p) => p.id))
}