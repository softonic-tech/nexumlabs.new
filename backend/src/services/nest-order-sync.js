/**
 * After a Vite/Stripe order is paid, mirror it into Nest Prisma tables
 * (`customer`, `order`, `order_item`, `payment`, `order_event`) so the Nest
 * dashboard can list/manage it.
 *
 * Checkout UX is unchanged — this only runs after payment success.
 *
 * Idempotent via order.providerCheckoutId = `vite:<storefrontOrderId>`.
 */

import { randomUUID } from 'node:crypto'
import { env } from '../config/env.js'
import { logger } from '../lib/logger.js'
import { getSupabase } from '../lib/supabase.js'
import {
  LABEL_PARCEL_WEIGHT_GRAMS,
  optionCodeForMethod,
  splitHouseNumber,
} from '../shipping/sendcloud-options.js'

const VITE_PREFIX = 'vite:'

function toMinor(amount) {
  return Math.round(Number(amount || 0) * 100)
}

function splitName(fullName) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return { firstName: 'Customer', lastName: '—' }
  if (parts.length === 1) return { firstName: parts[0].slice(0, 80), lastName: '—' }
  return {
    firstName: parts[0].slice(0, 80),
    lastName: parts.slice(1).join(' ').slice(0, 80),
  }
}

function countryCodeFrom(shipping = {}) {
  const raw = String(
    shipping.country || shipping.countryCode || shipping.state || '',
  )
    .trim()
    .toUpperCase()
  if (/^[A-Z]{2}$/.test(raw)) return raw
  // Checkout sometimes stores full country names in state/country.
  const map = {
    SPAIN: 'ES',
    ESPAÑA: 'ES',
    ESPANA: 'ES',
    FRANCE: 'FR',
    GERMANY: 'DE',
    PORTUGAL: 'PT',
    ITALY: 'IT',
    NETHERLANDS: 'NL',
    BELGIUM: 'BE',
  }
  return map[raw] || 'ES'
}

function nestOrderNumber(viteOrderId) {
  const id = String(viteOrderId || '').trim()
  if (id && id.length <= 20) return id
  return `NX-${Date.now().toString(36).toUpperCase()}`.slice(0, 20)
}

/** Prisma @updatedAt is client-side only — PostgREST inserts need timestamps set. */
function nowIso() {
  return new Date().toISOString()
}

async function callTextRpc(supabase, fnName) {
  const { data, error } = await supabase.rpc(fnName)
  if (error) throw error
  if (typeof data === 'string' && data) return data
  if (data && typeof data === 'object' && data.value) return String(data.value)
  return null
}

async function upsertCustomer(supabase, { email, name, phone }) {
  const { firstName, lastName } = splitName(name)
  const normalized = String(email).trim().toLowerCase()

  const { data: existing, error: findErr } = await supabase
    .from('customer')
    .select('id, firstName, lastName, phone')
    .eq('email', normalized)
    .maybeSingle()

  if (findErr) throw findErr

  if (existing?.id) {
    const patch = {}
    if (!existing.firstName && firstName) patch.firstName = firstName
    if ((!existing.lastName || existing.lastName === '—') && lastName) {
      patch.lastName = lastName
    }
    if (!existing.phone && phone) patch.phone = String(phone).slice(0, 32)
    if (Object.keys(patch).length) {
      patch.updatedAt = nowIso()
      await supabase.from('customer').update(patch).eq('id', existing.id)
    }
    return existing.id
  }

  const id = randomUUID()
  const stamp = nowIso()
  const { error: insertErr } = await supabase.from('customer').insert({
    id,
    email: normalized,
    firstName,
    lastName,
    phone: phone ? String(phone).slice(0, 32) : null,
    role: 'CUSTOMER',
    preferredLocale: 'es',
    createdAt: stamp,
    updatedAt: stamp,
  })
  if (insertErr) {
    // Race: another request created the same email — re-read.
    const { data: again, error: againErr } = await supabase
      .from('customer')
      .select('id')
      .eq('email', normalized)
      .maybeSingle()
    if (againErr || !again) throw insertErr
    return again.id
  }
  return id
}

/**
 * @param {{ orderId: string, paymentIntentId?: string | null }} args
 * @returns {Promise<{ synced: boolean, nestOrderId?: string, nestOrderNumber?: string, reason?: string }>}
 */
export async function syncPaidOrderToNest({ orderId, paymentIntentId = null }) {
  if (env.NEST_ORDER_SYNC_ENABLED === false) {
    return { synced: false, reason: 'disabled' }
  }
  if (!orderId) return { synced: false, reason: 'missing_order_id' }

  const supabase = getSupabase()
  const providerCheckoutId = `${VITE_PREFIX}${orderId}`

  const { data: existingNest, error: existErr } = await supabase
    .from('order')
    .select('id, orderNumber, status')
    .eq('providerCheckoutId', providerCheckoutId)
    .maybeSingle()

  if (existErr) throw existErr

  if (existingNest?.id) {
    if (existingNest.status !== 'PAID') {
      await supabase
        .from('order')
        .update({
          status: 'PAID',
          paidAt: nowIso(),
          updatedAt: nowIso(),
        })
        .eq('id', existingNest.id)
    }
    if (paymentIntentId) {
      await ensurePayment(supabase, {
        nestOrderId: existingNest.id,
        amount: null,
        currency: null,
        paymentIntentId,
        reuseOnly: true,
      })
    }
    logger.info(
      { vite_order_id: orderId, nest_order_id: existingNest.id },
      'Nest order sync: already linked',
    )
    return {
      synced: true,
      nestOrderId: existingNest.id,
      nestOrderNumber: existingNest.orderNumber,
      reason: 'already_synced',
    }
  }

  const { data: viteOrder, error: orderErr } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle()

  if (orderErr) throw orderErr
  if (!viteOrder) {
    logger.warn({ order_id: orderId }, 'Nest order sync: vite order missing')
    return { synced: false, reason: 'vite_order_not_found' }
  }

  const { data: viteItems, error: itemsErr } = await supabase
    .from('order_items')
    .select('*')
    .eq('order_id', orderId)

  if (itemsErr) throw itemsErr

  const ship = viteOrder.shipping || {}
  const { firstName, lastName } = splitName(viteOrder.customer_name)
  const country = countryCodeFrom(ship)
  const city = String(ship.suburb || ship.city || '—').slice(0, 120)
  const line1 = String(ship.line1 || ship.address || '—').slice(0, 200)
  const postal = String(ship.postcode || ship.postalCode || '00000').slice(0, 20)
  const phone = viteOrder.customer_phone || ship.phone || null

  const currency = String(env.STRIPE_CURRENCY || 'eur')
    .toLowerCase()
    .slice(0, 3)
  const subtotal = toMinor(viteOrder.subtotal)
  const shippingTotal = toMinor(viteOrder.shipping_fee)
  const discountTotal = toMinor(viteOrder.discount)
  const grandTotal = toMinor(viteOrder.total)

  const customerId = await upsertCustomer(supabase, {
    email: viteOrder.customer_email,
    name: viteOrder.customer_name,
    phone,
  })

  let orderNumber = nestOrderNumber(viteOrder.id)
  try {
    const allocated = await callTextRpc(supabase, 'next_order_number')
    if (allocated) orderNumber = allocated
  } catch (err) {
    logger.warn(
      { err: err.message },
      'next_order_number RPC unavailable; using storefront order id',
    )
  }

  let invoiceNumber = null
  try {
    invoiceNumber = await callTextRpc(supabase, 'allocate_invoice_number')
  } catch (err) {
    logger.warn(
      { err: err.message },
      'allocate_invoice_number RPC unavailable; leaving invoice null',
    )
  }

  const nestOrderId = randomUUID()
  const now = nowIso()

  const addressSnapshot = {
    shipFirstName: firstName,
    shipLastName: lastName,
    shipCompany: null,
    shipLine1: line1,
    shipLine2: ship.line2 ? String(ship.line2).slice(0, 200) : null,
    shipCity: city,
    shipRegion: ship.state ? String(ship.state).slice(0, 120) : null,
    shipPostalCode: postal,
    shipCountryCode: country,
    shipPhone: phone ? String(phone).slice(0, 32) : null,
    billFirstName: firstName,
    billLastName: lastName,
    billCompany: null,
    billLine1: line1,
    billLine2: ship.line2 ? String(ship.line2).slice(0, 200) : null,
    billCity: city,
    billRegion: ship.state ? String(ship.state).slice(0, 120) : null,
    billPostalCode: postal,
    billCountryCode: country,
    billPhone: phone ? String(phone).slice(0, 32) : null,
  }

  const orderRow = {
    id: nestOrderId,
    orderNumber,
    customerId,
    email: String(viteOrder.customer_email).trim().toLowerCase(),
    status: 'PAID',
    locale: 'es',
    currency,
    subtotal,
    discountTotal,
    shippingTotal,
    taxTotal: 0,
    grandTotal,
    refundedTotal: 0,
    discountCodes: [],
    ...addressSnapshot,
    invoiceNumber,
    shippingMethodName: String(
      ship.methodLabel || ship.method || 'Shipping',
    ).slice(0, 120),
    servicePointId: ship.servicePointId
      ? String(ship.servicePointId).slice(0, 32)
      : null,
    servicePointName: ship.servicePointName
      ? String(ship.servicePointName).slice(0, 120)
      : null,
    servicePointAddress: ship.servicePointAddress
      ? String(ship.servicePointAddress).slice(0, 255)
      : null,
    servicePointCarrierId: ship.servicePointCarrierId
      ? String(ship.servicePointCarrierId).slice(0, 64)
      : null,
    sendcloudOptionCode:
      (ship.shippingOptionCode && String(ship.shippingOptionCode).slice(0, 128)) ||
      optionCodeForMethod(ship.method, country) ||
      null,
    shipHouseNumber:
      String(ship.houseNumber || splitHouseNumber(line1).houseNumber || '').slice(0, 16) ||
      null,
    parcelWeightGrams: LABEL_PARCEL_WEIGHT_GRAMS,
    providerCheckoutId,
    placedAt: viteOrder.created_at || now,
    paidAt: now,
    updatedAt: now,
  }

  const { error: nestOrderErr } = await supabase.from('order').insert(orderRow)
  if (nestOrderErr) {
    // Unique race on providerCheckoutId — treat as success.
    if (/providerCheckoutId|duplicate|unique/i.test(nestOrderErr.message || '')) {
      const { data: raced } = await supabase
        .from('order')
        .select('id, orderNumber')
        .eq('providerCheckoutId', providerCheckoutId)
        .maybeSingle()
      if (raced) {
        return {
          synced: true,
          nestOrderId: raced.id,
          nestOrderNumber: raced.orderNumber,
          reason: 'race_already_synced',
        }
      }
    }
    throw nestOrderErr
  }

  const itemRows = (viteItems || []).map((item, index) => {
    const unitGross = toMinor(item.price)
    const qty = Math.max(1, Number(item.qty) || 1)
    const lineGross = unitGross * qty
    const skuBase = item.product_id || `vite-${orderId}-${index}`
    return {
      id: randomUUID(),
      orderId: nestOrderId,
      variantId: null,
      productName: String(item.name || 'Item').slice(0, 200),
      variantName: item.variant_label
        ? String(item.variant_label).slice(0, 120)
        : null,
      sku: String(skuBase).slice(0, 64),
      imageUrl: item.img ? String(item.img).slice(0, 1024) : null,
      quantity: qty,
      unitPriceNet: unitGross,
      unitPriceGross: unitGross,
      lineDiscount: 0,
      taxRateBps: 0,
      taxAmount: 0,
      lineTotalNet: lineGross,
      lineTotalGross: lineGross,
    }
  })

  if (itemRows.length) {
    const { error: nestItemsErr } = await supabase
      .from('order_item')
      .insert(itemRows)
    if (nestItemsErr) {
      logger.error(
        { err: nestItemsErr.message, nest_order_id: nestOrderId },
        'Nest order_item insert failed; order row already created',
      )
      throw nestItemsErr
    }
  }

  await ensurePayment(supabase, {
    nestOrderId,
    amount: grandTotal,
    currency,
    paymentIntentId:
      paymentIntentId ||
      extractPi(viteOrder.admin_notes) ||
      `vite-paid:${orderId}`,
    reuseOnly: false,
  })

  await supabase.from('order_event').insert({
    id: randomUUID(),
    orderId: nestOrderId,
    type: 'STOREFRONT_SYNC',
    message: `Synced from Vite storefront order ${orderId}${paymentIntentId ? ` (Stripe ${paymentIntentId})` : ''}.`.slice(
      0,
      1000,
    ),
    isInternal: true,
    createdAt: nowIso(),
  })

  // Trace link on the storefront order for support.
  const noteLine = `nest_order=${orderNumber}`
  const adminNotes = [viteOrder.admin_notes || '', noteLine]
    .filter(Boolean)
    .join('\n')
    .slice(0, 2000)
  await supabase.from('orders').update({ admin_notes: adminNotes }).eq('id', orderId)

  logger.info(
    {
      vite_order_id: orderId,
      nest_order_id: nestOrderId,
      nest_order_number: orderNumber,
    },
    'Nest order sync: created',
  )

  return {
    synced: true,
    nestOrderId,
    nestOrderNumber: orderNumber,
  }
}

function extractPi(notes) {
  const m = /stripe_payment_intent_id=(pi_[A-Za-z0-9_]+)/.exec(String(notes || ''))
  return m?.[1] || null
}

async function ensurePayment(
  supabase,
  { nestOrderId, amount, currency, paymentIntentId, reuseOnly },
) {
  if (!paymentIntentId) return

  const { data: existing } = await supabase
    .from('payment')
    .select('id')
    .eq('providerPaymentId', paymentIntentId)
    .maybeSingle()

  if (existing?.id) return

  if (reuseOnly && (amount == null || currency == null)) {
    const { data: ord } = await supabase
      .from('order')
      .select('grandTotal, currency')
      .eq('id', nestOrderId)
      .maybeSingle()
    amount = ord?.grandTotal ?? 0
    currency = ord?.currency || 'eur'
  }

  // PaymentProvider enum currently only allows WHOP. Store the Stripe PI in
  // providerPaymentId and mark SUCCEEDED so admin can see payment; Nest Whop
  // refunds will not apply until a STRIPE provider value exists.
  const stamp = nowIso()
  const { error } = await supabase.from('payment').insert({
    id: randomUUID(),
    orderId: nestOrderId,
    provider: 'WHOP',
    status: 'SUCCEEDED',
    amount: Number(amount) || 0,
    currency: String(currency || 'eur').slice(0, 3),
    providerPaymentId: String(paymentIntentId).slice(0, 191),
    capturedAt: stamp,
    createdAt: stamp,
    updatedAt: stamp,
  })

  if (error && !/duplicate|unique/i.test(error.message || '')) {
    throw error
  }
}

/** Fire-and-forget wrapper — never fails the Stripe webhook. */
export async function syncPaidOrderToNestSafe(args) {
  try {
    return await syncPaidOrderToNest(args)
  } catch (err) {
    logger.error(
      {
        err: err.message,
        code: err.code,
        details: err.details,
        vite_order_id: args?.orderId,
      },
      'Nest order sync failed (Stripe path unaffected)',
    )
    return { synced: false, reason: 'error', error: err.message }
  }
}
