/**
 * Google Tag Manager / GA4 ecommerce dataLayer (storefront).
 * Events: view_item_list, view_item, add_to_cart, view_cart, remove_from_cart,
 * begin_checkout, add_shipping_info, add_payment_info, purchase
 */

const CURRENCY = 'EUR'
const BRAND = 'Nexum Labs'

function ensureDataLayer() {
  if (typeof window === 'undefined') return null
  window.dataLayer = window.dataLayer || []
  return window.dataLayer
}

export function initDataLayer() {
  const dl = ensureDataLayer()
  if (!dl) return
  if (!dl._nexumInitialized) {
    dl._nexumInitialized = true
    dl.push({
      event: 'dataLayer_ready',
      page_type: 'storefront',
    })
  }
}

function pushEvent(event, ecommerce = {}) {
  const dl = ensureDataLayer()
  if (!dl) return
  dl.push({ ecommerce: null })
  const payload = {
    event,
    ecommerce: {
      currency: CURRENCY,
      ...ecommerce,
    },
  }
  dl.push(payload)
  if (import.meta.env.DEV) {
    console.info('[dataLayer]', event, payload.ecommerce)
  }
}

export function itemFromProduct(product, qty = 1) {
  if (!product) return null
  const price = Number(product.price) || 0
  const quantity = Math.max(1, Math.min(99, Number(qty) || 1))
  return {
    item_id: String(product.id || product.dbId || ''),
    item_name: String(product.name || product.compound || 'Product'),
    item_category: String(product.category || ''),
    item_brand: BRAND,
    item_variant: String(product.size || product.variantKey || ''),
    price,
    quantity,
  }
}

export function itemsValue(items = []) {
  return items.reduce((sum, row) => {
    const item = row.item_id ? row : itemFromProduct(row, row.qty)
    if (!item) return sum
    return sum + item.price * item.quantity
  }, 0)
}

function cartLinesToItems(lines) {
  return (lines || [])
    .map((line) => itemFromProduct(line, line.qty))
    .filter(Boolean)
}

export function trackViewItemList({ itemListId = 'catalogue', itemListName = 'Shop', products = [] }) {
  const items = products
    .map((p) => itemFromProduct(p, 1))
    .filter(Boolean)
    .slice(0, 50)
  if (!items.length) return
  pushEvent('view_item_list', {
    item_list_id: itemListId,
    item_list_name: itemListName,
    items,
  })
}

export function trackViewItem(product, qty = 1) {
  const item = itemFromProduct(product, qty)
  if (!item) return
  pushEvent('view_item', {
    value: item.price * item.quantity,
    items: [item],
  })
}

export function trackAddToCart(product, qty = 1) {
  const item = itemFromProduct(product, qty)
  if (!item) return
  pushEvent('add_to_cart', {
    value: item.price * item.quantity,
    items: [item],
  })
}

export function trackRemoveFromCart(product, qty = 1) {
  const item = itemFromProduct(product, qty)
  if (!item) return
  pushEvent('remove_from_cart', {
    value: item.price * item.quantity,
    items: [item],
  })
}

export function trackViewCart(cartItems, totals) {
  const items = cartLinesToItems(cartItems)
  if (!items.length) return
  pushEvent('view_cart', {
    value: Number(totals?.grandTotal ?? totals?.total ?? itemsValue(items)) || itemsValue(items),
    coupon: totals?.promoCode || undefined,
    items,
  })
}

export function trackBeginCheckout(cartItems, totals) {
  const items = cartLinesToItems(cartItems)
  if (!items.length) return
  pushEvent('begin_checkout', {
    value: Number(totals?.grandTotal ?? totals?.total ?? itemsValue(items)) || itemsValue(items),
    coupon: totals?.promoCode || undefined,
    items,
  })
}

export function trackAddShippingInfo(cartItems, totals, shippingTier = '') {
  const items = cartLinesToItems(cartItems)
  if (!items.length) return
  pushEvent('add_shipping_info', {
    value: Number(totals?.grandTotal ?? totals?.total ?? itemsValue(items)) || itemsValue(items),
    coupon: totals?.promoCode || undefined,
    shipping_tier: shippingTier || totals?.shipMethod?.name || '',
    items,
  })
}

export function trackAddPaymentInfo(cartItems, totals, paymentType = 'card') {
  const items = cartLinesToItems(cartItems)
  if (!items.length) return
  pushEvent('add_payment_info', {
    value: Number(totals?.grandTotal ?? totals?.total ?? itemsValue(items)) || itemsValue(items),
    coupon: totals?.promoCode || undefined,
    payment_type: paymentType,
    items,
  })
}

export function trackPurchase({
  transactionId,
  value,
  tax = 0,
  shipping = 0,
  coupon = '',
  items = [],
}) {
  if (!transactionId) return
  const key = `nexum.dl.purchase.${transactionId}`
  try {
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    /* ignore */
  }

  const lineItems = items.length
    ? items.map((row) =>
        itemFromProduct(
          {
            id: row.id,
            name: row.compound ? `${row.compound} ${row.size || ''}`.trim() : row.name,
            compound: row.compound,
            size: row.size,
            price: row.price,
            category: row.category,
          },
          row.qty,
        ),
      ).filter(Boolean)
    : []

  pushEvent('purchase', {
    transaction_id: String(transactionId),
    value: Number(value) || itemsValue(lineItems),
    tax: Number(tax) || 0,
    shipping: Number(shipping) || 0,
    coupon: coupon || undefined,
    items: lineItems,
  })
}