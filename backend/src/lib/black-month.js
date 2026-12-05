function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100
}

export function isBacWaterItem(item) {
  const id = String(item.product_id || item.productId || '').toLowerCase()
  if (id.includes('bac-water') || id.includes('bacteriostatic')) return true
  const name = String(item.name || '').toLowerCase()
  return name.includes('bacteriostatic') || /\bbac\s*water\b/.test(name)
}

/** Rebuild 2×1 free lines server-side; strip client duplicates. BAC water excluded. */
export function withBlackMonthFreeItems(items, enabled = true) {
  if (!enabled) return items || []
  const result = []
  for (const item of items || []) {
    const free = !!item.is_free
    if (free && !isBacWaterItem(item)) continue
    result.push(item)
    if (!free && !isBacWaterItem(item)) {
      result.push({
        ...item,
        price: 0,
        is_free: true,
      })
    }
  }
  return result
}

export function paidSubtotal(items) {
  return round2(
    (items || [])
      .filter((item) => !item.is_free)
      .reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0),
  )
}

export function applyBlackMonthToCheckout(body, { enabled = true } = {}) {
  const items = withBlackMonthFreeItems(body.items || [], enabled)
  const subtotal = paidSubtotal(items)
  const shipping = round2(body.shipping_cost)
  const discount = round2(body.discount_amount || 0)
  const total = Math.max(0, round2(subtotal + shipping - discount))
  return { items, subtotal, total }
}