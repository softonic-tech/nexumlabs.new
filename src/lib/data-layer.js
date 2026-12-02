/**
 * Google Tag Manager / GA4 ecommerce dataLayer (storefront).
 * Events: view_item_list, view_item, add_to_cart, view_cart, remove_from_cart,
 * begin_checkout, add_shipping_info, add_payment_info, purchase
 *
 * Purchase / checkout events also push customer fields at the dataLayer root and in
 * `user_data` (GA4 enhanced conversions): email, phone_number, first_name, last_name,
 * address, city, country, postal_code.
 */

const CURRENCY = 'EUR'
const BRAND = 'Nexum Labs'

/** ISO 3166-1 alpha-2 → E.164 country calling code (EU storefront). */
const DIAL_CODE = {
  BE: '32',
  FR: '33',
  DE: '49',
  IT: '39',
  LU: '352',
  NL: '31',
  PT: '351',
  ES: '34',
}

export function formatPhoneE164(phone, countryCode = '') {
  const raw = String(phone || '').trim()
  if (!raw) return ''
  let digits = raw.replace(/\D/g, '')
  if (!digits) return ''

  if (raw.startsWith('+')) {
    return `+${digits}`
  }

  const iso = String(countryCode || '').trim().toUpperCase()
  const dial = DIAL_CODE[iso]

  if (dial && digits.startsWith(dial) && digits.length >= dial.length + 8) {
    return `+${digits}`
  }

  if (dial) {
    if (digits.startsWith('00')) digits = digits.slice(2)
    if (digits.startsWith('0')) digits = digits.slice(1)
    if (digits.length >= 8) return `+${dial}${digits}`
  }

  if (digits.length >= 11) return `+${digits}`
  return ''
}

function createEventId(event, ecommerce = {}) {
  const tx = ecommerce.transaction_id
  if (event === 'purchase' && tx) return `purchase_${tx}`
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${event}_${crypto.randomUUID()}`
  }
  return `${event}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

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

function splitFullName(fullName) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return { first_name: '', last_name: '' }
  if (parts.length === 1) return { first_name: parts[0], last_name: '' }
  return { first_name: parts[0], last_name: parts.slice(1).join(' ') }
}

/** @returns {{ flat: Record<string, string>, user_data: Record<string, unknown> } | null} */
export function customerFromCheckout(source) {
  if (source == null || typeof source !== 'object') return null
  const ship = source.shipping && typeof source.shipping === 'object' ? source.shipping : {}
  const line1 = String(ship.line1 || source.line1 || '').trim()
  const line2 = String(ship.line2 || source.line2 || '').trim()
  const address = [line1, line2].filter(Boolean).join(', ')
  const city = String(ship.suburb || source.suburb || '').trim()
  const postal_code = String(ship.postcode || source.postcode || '').trim()
  const country = String(ship.country || ship.state || source.country || source.state || '').trim()
  const region = String(ship.state || source.state || country || '').trim()
  const email = String(source.email || '').trim().toLowerCase()
  const phoneRaw = String(source.phone || source.phone_number || '').trim()
  const phone_number = formatPhoneE164(phoneRaw, country) || phoneRaw
  const { first_name, last_name } = splitFullName(source.name)
  const external_id = String(
    source.externalId || source.userId || source.user_id || source.orderId || '',
  ).trim()

  const flat = {}
  if (email) flat.email = email
  if (phone_number) flat.phone_number = phone_number
  if (region) flat.region = region
  if (region) flat.state = region
  if (external_id) flat.external_id = external_id
  if (first_name) flat.first_name = first_name
  if (last_name) flat.last_name = last_name
  if (address) flat.address = address
  if (city) flat.city = city
  if (country) flat.country = country
  if (postal_code) flat.postal_code = postal_code

  if (!Object.keys(flat).length) return null

  const user_data = {}
  if (email) user_data.email_address = email
  if (phone_number) user_data.phone_number = phone_number
  if (external_id) user_data.external_id = external_id

  const addressBlock = {}
  if (first_name) addressBlock.first_name = first_name
  if (last_name) addressBlock.last_name = last_name
  if (address) addressBlock.street = address
  if (city) addressBlock.city = city
  if (postal_code) addressBlock.postal_code = postal_code
  if (country) addressBlock.country = country
  if (region) addressBlock.region = region
  if (Object.keys(addressBlock).length) user_data.address = addressBlock

  return { flat, user_data }
}

function pushEvent(event, ecommerce = {}, customer = null, options = {}) {
  const dl = ensureDataLayer()
  if (!dl) return
  dl.push({ ecommerce: null })
  const eventId = options.eventId || createEventId(event, ecommerce)
  const payload = {
    event,
    event_id: eventId,
    ecommerce: {
      currency: CURRENCY,
      ...ecommerce,
    },
  }
  if (options.externalId) payload.external_id = String(options.externalId)
  if (options.paymentStatus) {
    payload.payment_status = options.paymentStatus
    payload.payment_confirmation = options.paymentStatus === 'paid'
  }
  if (options.customerConsent === true) {
    payload.customer_data_consent = 'granted'
    payload.customer_data_protection = 'verified'
  }
  if (customer?.flat) {
    Object.assign(payload, customer.flat)
  }
  if (customer?.user_data && Object.keys(customer.user_data).length) {
    payload.user_data = customer.user_data
  }
  if (payload.external_id == null && customer?.flat?.external_id) {
    payload.external_id = customer.flat.external_id
  }
  dl.push(payload)
  if (import.meta.env.DEV) {
    console.info('[dataLayer]', event, {
      event_id: payload.event_id,
      ecommerce: payload.ecommerce,
      ...customer?.flat,
    })
  }
}

export function itemFromProduct(product, qty = 1) {
  if (!product) return null
  const price = Number(product.price) || 0
  const quantity = Math.max(1, Math.min(99, Number(qty) || 1))
  const itemId = String(product.id || product.dbId || '')
  const itemName = String(product.name || product.compound || 'Product')
  const category = String(
    product.category || product.categoryLabel || product.item_category || 'peptides',
  )
    .trim()
    .toLowerCase()
  return {
    item_id: itemId,
    item_name: itemName,
    product_id: itemId,
    product_name: itemName,
    item_category: category || 'peptides',
    product_category: category || 'peptides',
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

export function trackBeginCheckout(cartItems, totals, customerSource = null) {
  const items = cartLinesToItems(cartItems)
  if (!items.length) return
  pushEvent(
    'begin_checkout',
    {
      value: Number(totals?.grandTotal ?? totals?.total ?? itemsValue(items)) || itemsValue(items),
      coupon: totals?.promoCode || undefined,
      items,
    },
    customerFromCheckout(customerSource),
  )
}

export function trackAddShippingInfo(cartItems, totals, shippingTier = '', customerSource = null) {
  const items = cartLinesToItems(cartItems)
  if (!items.length) return
  pushEvent(
    'add_shipping_info',
    {
      value: Number(totals?.grandTotal ?? totals?.total ?? itemsValue(items)) || itemsValue(items),
      coupon: totals?.promoCode || undefined,
      shipping_tier: shippingTier || totals?.shipMethod?.name || '',
      items,
    },
    customerFromCheckout(customerSource),
  )
}

export function trackAddPaymentInfo(cartItems, totals, paymentType = 'card', customerSource = null) {
  const items = cartLinesToItems(cartItems)
  if (!items.length) return
  pushEvent(
    'add_payment_info',
    {
      value: Number(totals?.grandTotal ?? totals?.total ?? itemsValue(items)) || itemsValue(items),
      coupon: totals?.promoCode || undefined,
      payment_type: paymentType,
      items,
    },
    customerFromCheckout(customerSource),
  )
}

export function trackPurchase({
  transactionId,
  value,
  tax = 0,
  shipping = 0,
  coupon = '',
  items = [],
  customer: customerSource = null,
  userId = '',
  paymentStatus = 'paid',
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

  const customerSourceEnriched =
    customerSource && typeof customerSource === 'object'
      ? {
          ...customerSource,
          orderId: customerSource.orderId || transactionId,
          userId: customerSource.userId || userId || '',
          externalId: customerSource.externalId || userId || customerSource.orderId || transactionId,
        }
      : customerSource

  const customer = customerFromCheckout(customerSourceEnriched)

  const purchaseValue = Number(value) || itemsValue(lineItems)
  const txId = String(transactionId)
  const rootMeta = {
    transaction_id: txId,
    value: purchaseValue,
    currency: CURRENCY,
  }
  const customerPayload = customer
    ? { flat: { ...customer.flat, ...rootMeta }, user_data: customer.user_data }
    : { flat: rootMeta }

  pushEvent(
    'purchase',
    {
      transaction_id: txId,
      value: purchaseValue,
      tax: Number(tax) || 0,
      shipping: Number(shipping) || 0,
      coupon: coupon || undefined,
      items: lineItems,
    },
    customerPayload,
    {
      eventId: `purchase_${txId}`,
      externalId: userId || txId,
      paymentStatus: paymentStatus || 'paid',
      customerConsent: true,
    },
  )
}