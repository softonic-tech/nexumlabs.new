/**
 * Stripe service — ported from Pepnova.
 * Creates PaymentIntents for in-page Elements and handles webhooks.
 */

import Stripe from 'stripe'
import { env } from '../config/env.js'
import { logger } from '../lib/logger.js'
import { getSupabase } from '../lib/supabase.js'
import { syncPaidOrderToNestSafe } from '../services/nest-order-sync.js'

let client = null

export function stripeEnabled() {
  return !!env.STRIPE_SECRET_KEY
}

export function getStripe() {
  if (client) return client
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error('Stripe is not configured: STRIPE_SECRET_KEY is missing')
  }
  client = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: '2024-06-20',
    maxNetworkRetries: 2,
  })
  return client
}

function toStripeUnit(amount) {
  return Math.round(Number(amount) * 100)
}

function presentmentCurrency(order) {
  return String(order.currency || env.STRIPE_CURRENCY || 'eur').toLowerCase()
}

function presentmentRate(order) {
  return Number(order.currency_rate || 1)
}

/** Create a PaymentIntent for in-page Stripe Elements flow. */
export async function createPaymentIntent({ order }) {
  if (!stripeEnabled()) {
    throw new Error('Stripe is not configured on the server')
  }
  const stripe = getStripe()
  const currency = presentmentCurrency(order)
  const currencyRate = presentmentRate(order)
  const presentmentTotal = Math.round(Number(order.total || 0) * currencyRate * 100) / 100
  const amount = toStripeUnit(presentmentTotal)
  if (!amount || amount < 50) {
    throw new Error('Invalid payment amount')
  }

  return stripe.paymentIntents.create({
    amount,
    currency,
    receipt_email: order.customer_email,
    payment_method_types: ['card'],
    metadata: {
      order_id: String(order.id),
      order_number: order.id,
      user_id: order.user_id ? String(order.user_id) : '',
      affiliate_code: order.affiliate_code || '',
      total_base: Number(order.total || 0).toFixed(2),
      currency_rate: String(currencyRate),
    },
  })
}

/** Normalize body for Stripe signature check (Buffer required; Vercel may pass string). */
export function toWebhookRawBody(body) {
  if (Buffer.isBuffer(body)) return body
  if (typeof body === 'string') return Buffer.from(body, 'utf8')
  if (body == null) return Buffer.alloc(0)
  // Last resort — signature will fail if Vercel already parsed JSON; prefer raw.
  return Buffer.from(JSON.stringify(body), 'utf8')
}

export function verifyWebhook(rawBody, signature) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured')
  }
  return getStripe().webhooks.constructEvent(
    toWebhookRawBody(rawBody),
    signature,
    env.STRIPE_WEBHOOK_SECRET,
  )
}

async function markOrderPaid({ orderId, paymentIntentId }) {
  if (!orderId) return null
  const supabase = getSupabase()
  const { data: order, error } = await supabase
    .from('orders')
    .select('id, status, notes, admin_notes')
    .eq('id', orderId)
    .maybeSingle()

  if (error) throw error
  if (!order) {
    logger.warn({ order_id: orderId }, 'Stripe webhook: order not found')
    return null
  }

  if (order.status === 'Awaiting payment') {
    const adminNotes = [
      order.admin_notes || '',
      paymentIntentId ? `stripe_payment_intent_id=${paymentIntentId}` : '',
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 2000)

    const { error: updateError } = await supabase
      .from('orders')
      .update({
        status: 'Payment received',
        payment_method: 'stripe',
        admin_notes: adminNotes,
      })
      .eq('id', orderId)

    if (updateError) throw updateError
  }

  // Link into Nest tables for the Nest dashboard (never breaks Stripe path).
  // Must await on Vercel serverless — fire-and-forget is killed after the response.
  await syncPaidOrderToNestSafe({ orderId, paymentIntentId })

  return order
}

export async function handlePaymentIntentSucceeded(intent) {
  const orderId = intent?.metadata?.order_id || intent?.metadata?.order_number
  await markOrderPaid({
    orderId,
    paymentIntentId: intent?.id,
  })
}

export async function handlePaymentIntentFailed(intent) {
  logger.warn(
    { intent_id: intent?.id, code: intent?.last_payment_error?.code },
    'Stripe payment_intent.payment_failed',
  )
}

export async function handleCheckoutSessionCompleted(session) {
  const orderId =
    session?.metadata?.order_id ||
    session?.metadata?.order_number ||
    session?.client_reference_id
  const paymentIntentId =
    typeof session?.payment_intent === 'string'
      ? session.payment_intent
      : session?.payment_intent?.id
  await markOrderPaid({ orderId, paymentIntentId })
}

export async function handleCheckoutSessionExpired(session) {
  const orderId =
    session?.metadata?.order_id ||
    session?.metadata?.order_number ||
    session?.client_reference_id
  if (!orderId) return

  const supabase = getSupabase()
  const { data: order } = await supabase
    .from('orders')
    .select('id, status')
    .eq('id', orderId)
    .maybeSingle()

  if (!order || order.status !== 'Awaiting payment') return

  await supabase.from('orders').update({ status: 'Cancelled' }).eq('id', orderId)
}

export async function handleChargeRefunded(charge) {
  const paymentIntentId =
    typeof charge?.payment_intent === 'string'
      ? charge.payment_intent
      : charge?.payment_intent?.id
  if (!paymentIntentId) return

  const sessions = await getStripe().checkout.sessions.list({
    payment_intent: paymentIntentId,
    limit: 1,
  })
  const orderId =
    sessions?.data?.[0]?.metadata?.order_id ||
    sessions?.data?.[0]?.metadata?.order_number
  if (!orderId) return

  const supabase = getSupabase()
  await supabase.from('orders').update({ status: 'Cancelled' }).eq('id', orderId)
}

export async function dispatchWebhookEvent(event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await handleCheckoutSessionCompleted(event.data.object)
      break
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed':
      await handleCheckoutSessionExpired(event.data.object)
      break
    case 'payment_intent.payment_failed':
      await handlePaymentIntentFailed(event.data.object)
      break
    case 'payment_intent.succeeded':
      await handlePaymentIntentSucceeded(event.data.object)
      break
    case 'charge.refunded':
      await handleChargeRefunded(event.data.object)
      break
    default:
      logger.debug({ type: event.type }, 'Unhandled Stripe event type')
  }
}
