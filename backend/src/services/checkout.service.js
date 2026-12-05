/**
 * Create pending Supabase order + Stripe PaymentIntent.
 * Payload shape matches Pepnova's createSessionSchema / createStripePaymentIntent.
 */

import { env } from '../config/env.js'
import { badRequest } from '../lib/errors.js'
import { logger } from '../lib/logger.js'
import { getSupabase } from '../lib/supabase.js'
import { createPaymentIntent } from '../payments/stripe-service.js'
import { getServicePoint, sendcloudEnabled } from '../shipping/sendcloud-client.js'
import {
  carrierCodeForOption,
  countryCode,
  optionCodeForMethod,
  splitHouseNumber,
} from '../shipping/sendcloud-options.js'
import { applyBlackMonthToCheckout } from '../lib/black-month.js'

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100
}

function currencyRateFor(currency) {
  if (currency === 'gbp') return Number(env.STRIPE_GBP_RATE || 0.86)
  if (currency === 'usd') return Number(env.STRIPE_USD_RATE || 1.08)
  return Number(env.STRIPE_EUR_RATE || 1)
}

function generateOrderId() {
  const stamp = Date.now().toString(36).toUpperCase()
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `NX-${stamp}-${rand}`
}

/**
 * @param {object} body Validated checkout payload (Pepnova-compatible).
 * @returns {Promise<{ client_secret: string, payment_intent_id: string, order_number: string, order_id: string }>}
 */
export async function createPaymentIntentOrder(body) {
  const blackMonth = applyBlackMonthToCheckout(body)
  const checkoutBody = {
    ...body,
    items: blackMonth.items,
    subtotal: blackMonth.subtotal,
    total: blackMonth.total,
  }

  const currency = checkoutBody.currency || env.STRIPE_CURRENCY || 'eur'
  const currencyRate = currencyRateFor(currency)
  const orderId = generateOrderId()
  const supabase = getSupabase()

  const customerName = [checkoutBody.customer_first_name, checkoutBody.customer_last_name]
    .filter(Boolean)
    .join(' ')
    .trim()

  const line1 =
    body.shipping_line1 ||
    String(body.shipping_address || '')
      .split(',')[0]
      ?.trim() ||
    body.shipping_address

  const destination = countryCode({
    country: body.shipping_country || body.shipping_state,
  })
  const method = String(body.shipping_method || '')
  const option = optionCodeForMethod(method, destination)
  const needsPoint = method === 'pickup' || method === 'inpost' || method === 'ups'
  if (needsPoint && !option) {
    throw badRequest(
      'InPost does not ship to this country. Choose UPS.',
      'rate_not_mapped',
    )
  }

  let verifiedPoint = null
  if (needsPoint) {
    if (!body.service_point_id) {
      throw badRequest('Choose a pickup point', 'service_point_required')
    }
    if (!sendcloudEnabled()) {
      throw badRequest('Pickup points are unavailable', 'sendcloud_disabled')
    }
    try {
      verifiedPoint = await getServicePoint(body.service_point_id)
    } catch {
      throw badRequest('Pickup point is not available', 'service_point_unavailable')
    }
    const expected = carrierCodeForOption(option)
    if (
      verifiedPoint?.isExpired ||
      verifiedPoint?.carrierCode !== expected ||
      (verifiedPoint?.countryCode && verifiedPoint.countryCode !== destination)
    ) {
      throw badRequest(
        'Pickup point does not match the shipping method',
        'service_point_carrier_mismatch',
      )
    }
  }

  const address = splitHouseNumber(line1)
  const shipping = {
    line1,
    line2: body.shipping_line2 || '',
    address: body.shipping_address,
    suburb: body.shipping_suburb,
    state: body.shipping_state,
    postcode: body.shipping_postcode,
    country: body.shipping_country || body.shipping_state,
    houseNumber: address.houseNumber,
    method,
    methodLabel: body.shipping_method_label || body.shipping_method,
    shippingOptionCode: option || null,
    carrierCode: verifiedPoint?.carrierCode || null,
    servicePointId: verifiedPoint?.id || body.service_point_id || null,
    servicePointName: verifiedPoint?.name || body.service_point_name || null,
    servicePointAddress: body.service_point_address || null,
    servicePointCarrierId: verifiedPoint?.carrierServicePointId || null,
  }

  const orderRow = {
    id: orderId,
    status: 'Awaiting payment',
    payment_method: 'stripe',
    customer_email: body.customer_email.toLowerCase(),
    customer_name: customerName,
    customer_phone: body.customer_phone || '',
    shipping,
    subtotal: round2(checkoutBody.subtotal),
    shipping_fee: round2(checkoutBody.shipping_cost),
    discount: round2(checkoutBody.discount_amount || 0),
    total: round2(checkoutBody.total),
    points_earned: Math.max(0, Math.floor(checkoutBody.points_redeemed ? 0 : checkoutBody.subtotal || 0)),
    notes: body.customer_notes || '',
    affiliate_code: String(body.affiliate_code || '').trim().toLowerCase(),
    ...(body.user_id ? { user_id: body.user_id } : {}),
  }

  const { error: orderError } = await supabase.from('orders').insert(orderRow)
  if (orderError) {
    logger.error({ err: orderError.message }, 'Order insert failed')
    throw badRequest(orderError.message, 'order_create_failed')
  }

  const itemRows = (checkoutBody.items || []).map((it) => ({
    order_id: orderId,
    product_id: it.product_id || null,
    name: it.name,
    variant_label: it.dosage || '',
    qty: it.quantity,
    price: round2(it.price),
    img: '',
  }))

  const { error: itemsError } = await supabase.from('order_items').insert(itemRows)
  if (itemsError) {
    await supabase.from('orders').delete().eq('id', orderId)
    logger.error({ err: itemsError.message }, 'Order items insert failed')
    throw badRequest(itemsError.message, 'order_items_failed')
  }

  const orderForStripe = {
    id: orderId,
    total: orderRow.total,
    currency,
    currency_rate: currencyRate,
    customer_email: orderRow.customer_email,
    user_id: body.user_id || null,
    affiliate_code: body.affiliate_code || '',
  }

  try {
    const paymentIntent = await createPaymentIntent({ order: orderForStripe })
    await supabase
      .from('orders')
      .update({
        admin_notes: `stripe_payment_intent_id=${paymentIntent.id}`,
      })
      .eq('id', orderId)

    return {
      client_secret: paymentIntent.client_secret,
      payment_intent_id: paymentIntent.id,
      order_number: orderId,
      order_id: orderId,
    }
  } catch (err) {
    await supabase.from('order_items').delete().eq('order_id', orderId).catch(() => {})
    await supabase.from('orders').delete().eq('id', orderId).catch(() => {})
    logger.error({ err: err.message }, 'Stripe payment intent creation failed')
    throw badRequest(`Stripe error: ${err.message}`, 'stripe_error')
  }
}
