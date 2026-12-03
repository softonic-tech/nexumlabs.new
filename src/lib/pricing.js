/**
 * Display pricing rules aligned with Nexum Labs storefront defaults (EUR, EU shipping).
 */

export const CURRENCY = 'EUR'
export const SHIPPING_FLAT = 8.95
export const FREE_SHIPPING_THRESHOLD = 250
/** Goods subtotal (after discounts) needed for a complimentary bac-water line at checkout. */
export const FREE_BAC_WATER_THRESHOLD = 300
export const POINTS_PER_DOLLAR = 2

/** rateId values match backend/src/shipping/rates.js (SendCloud carriers). */
export const SHIP_METHODS = [
  {
    id: 'pickup',
    name: 'InPost pickup point',
    eta: '3–5 days after dispatch',
    price: 8.95,
    deliveryType: 'SERVICE_POINT',
  },
  {
    id: 'ups',
    name: 'UPS pickup point',
    eta: '2–4 days after dispatch',
    price: 19.99,
    deliveryType: 'SERVICE_POINT',
  },
]

export function shipMethodById(id, methods = SHIP_METHODS) {
  const list = Array.isArray(methods) && methods.length ? methods : SHIP_METHODS
  return list.find((method) => method.id === id) || list[0]
}

/** Fetch enabled tariffs from the backend; falls back to SHIP_METHODS. */
export async function fetchShipMethods() {
  try {
    const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
    const url = base ? `${base}/api/shipping/rates` : '/api/shipping/rates'
    const response = await fetch(url)
    if (!response.ok) return SHIP_METHODS
    const payload = await response.json()
    const rates = Array.isArray(payload?.rates) ? payload.rates : []
    if (!rates.length) return SHIP_METHODS
    return rates.map((rate) => ({
      id: rate.id,
      name: rate.name,
      eta: rate.eta || '',
      price: Math.max(0, Number(rate.price) || 0),
      deliveryType: rate.deliveryType || 'SERVICE_POINT',
    }))
  } catch {
    return SHIP_METHODS
  }
}

export const PROMO_CODES = {
  NEXUM15: { code: 'NEXUM15', percent: 15, label: '15% welcome offer' },
  TIGER15: { code: 'NEXUM15', percent: 15, label: '15% welcome offer' },
}

/** @deprecated Cart discounts use {@link QUANTITY_VOLUME_TIERS} (per SKU qty). */
export const STACK_TIERS = [
  { min: 4, percent: 15, label: '4+ compound stack' },
  { min: 3, percent: 10, label: '3 compound stack' },
  { min: 2, percent: 5, label: '2 compound stack' },
]

/** Buy-more-save on each product line (qty of the same variant). */
export const QUANTITY_VOLUME_TIERS = [
  { minQty: 3, percent: 10 },
  { minQty: 2, percent: 5 },
]

export function quantityVolumePercent(qty) {
  const n = Math.floor(Number(qty) || 0)
  if (n >= 3) return 10
  if (n >= 2) return 5
  return 0
}

/** One complimentary unit of the same product for each unit paid. */
export function bogoFreeQty(paidQty) {
  const n = Math.floor(Number(paidQty) || 0)
  return n > 0 ? n : 0
}

export function unitPriceWithVolume(unitPrice, qty) {
  const pct = quantityVolumePercent(qty)
  const base = Number(unitPrice) || 0
  return round2(base * (1 - pct / 100))
}

export function lineVolumeDiscount(item) {
  const pct = quantityVolumePercent(item.qty)
  if (!pct) return 0
  const lineSubtotal = (Number(item.price) || 0) * (Number(item.qty) || 0)
  return round2((lineSubtotal * pct) / 100)
}

export function cartVolumeDiscount(items) {
  return round2(items.reduce((sum, item) => sum + lineVolumeDiscount(item), 0))
}

export function cartHasVolumeDiscount(items) {
  return items.some((item) => quantityVolumePercent(item.qty) > 0)
}

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })

export function money(amount) {
  const n = Number(amount) || 0
  return euro.format(n)
}

export function round2(amount) {
  return Math.round((Number(amount) || 0) * 100) / 100
}

export function instalments(price) {
  const n = Number(price) || 0
  return {
    afterpay: n / 4,
    zip: n / 6,
    klarna: n / 3,
  }
}

export function stackTierFor(distinctCount) {
  return STACK_TIERS.find((tier) => distinctCount >= tier.min) || null
}

export function lookupPromo(code) {
  if (!code) return null
  const normalized = String(code).trim().toUpperCase()
  if (normalized === 'TIGER15') return PROMO_CODES.NEXUM15
  return PROMO_CODES[normalized] || null
}

export function calculateTotals(items, promoCode, shipMethodId = 'pickup', shipMethods = SHIP_METHODS) {
  const subtotal = round2(
    items.reduce((sum, item) => sum + item.price * item.qty, 0),
  )

  const volumeDiscount = cartVolumeDiscount(items)
  const promo = lookupPromo(promoCode)
  const method = shipMethodById(shipMethodId, shipMethods)

  let discount = 0
  let discountPercent = 0
  let appliedSource = null
  let tier = null

  if (promo) {
    discountPercent = promo.percent
    discount = round2((subtotal * promo.percent) / 100)
    appliedSource = 'promo'
  } else if (volumeDiscount > 0) {
    discount = volumeDiscount
    const maxLinePct = Math.max(0, ...items.map((item) => quantityVolumePercent(item.qty)))
    discountPercent = maxLinePct
    appliedSource = 'volume'
    tier = {
      min: maxLinePct === 10 ? 3 : 2,
      percent: maxLinePct,
      label: `${maxLinePct}% volume`,
    }
  }
  const goods = round2(subtotal - discount)

  const freeShipping = goods >= FREE_SHIPPING_THRESHOLD || goods === 0
  const shippingFee = freeShipping ? 0 : method.price
  const total = round2(goods + shippingFee)
  const pointsEarned = Math.floor(goods * POINTS_PER_DOLLAR)

  return {
    subtotal,
    discount,
    volumeDiscount,
    discountPercent,
    appliedSource,
    tier,
    promo,
    goods,
    shippingFee,
    freeShipping,
    freeShippingRemaining: freeShipping ? 0 : round2(FREE_SHIPPING_THRESHOLD - goods),
    shipMethod: method,
    total,
    pointsEarned,
    itemCount: items.reduce((sum, item) => sum + item.qty, 0),
  }
}

export function generateOrderId() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-6)
  const noise = Math.random().toString(36).toUpperCase().slice(2, 5)
  return `NXM-${stamp}${noise}`
}