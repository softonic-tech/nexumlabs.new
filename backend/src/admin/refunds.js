import { getSupabase } from '../lib/supabase.js'
import { AppError, badRequest } from '../lib/errors.js'
import { getStripe, stripeEnabled } from '../payments/stripe-service.js'

const REASONS = new Set([
  'requested_by_customer',
  'duplicate',
  'fraudulent',
  'withdrawal_right',
  'damaged',
  'other',
])

function extractPiFromNotes(notes) {
  const m = /stripe_payment_intent_id=(pi_[A-Za-z0-9_]+)/.exec(String(notes || ''))
  return m?.[1] || null
}

/**
 * Create a Stripe refund for an order and update refunded_total / status.
 * Body: { amount?: number (major units), reason?: string, note?: string }
 */
export async function refundOrder(orderId, body = {}) {
  if (!stripeEnabled()) {
    throw new AppError('Stripe is not configured', {
      status: 503,
      code: 'stripe_disabled',
    })
  }

  const supabase = getSupabase()
  const { data: order, error } = await supabase
    .from('orders')
    .select(
      'id, status, total, refunded_total, payment_method, stripe_payment_intent_id, admin_notes, refund_reason',
    )
    .eq('id', orderId)
    .maybeSingle()

  if (error) throw error
  if (!order) {
    throw new AppError('Order not found', { status: 404, code: 'not_found' })
  }

  if (order.payment_method !== 'stripe') {
    throw badRequest('Only Stripe orders can be refunded via API', 'not_stripe')
  }

  const piId =
    order.stripe_payment_intent_id || extractPiFromNotes(order.admin_notes)
  if (!piId) {
    throw badRequest(
      'No Stripe payment intent on this order',
      'missing_payment_intent',
    )
  }

  const total = Number(order.total || 0)
  const already = Number(order.refunded_total || 0)
  const remaining = Math.round((total - already) * 100) / 100
  if (remaining <= 0) {
    throw badRequest('Order is already fully refunded', 'already_refunded')
  }

  let amount = body.amount == null || body.amount === '' ? remaining : Number(body.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw badRequest('Refund amount must be a positive number')
  }
  amount = Math.round(amount * 100) / 100
  if (amount > remaining + 0.001) {
    throw badRequest(`Amount exceeds remaining refundable (${remaining.toFixed(2)})`)
  }

  const reasonRaw = String(body.reason || 'requested_by_customer').toLowerCase()
  if (!REASONS.has(reasonRaw)) {
    throw badRequest(`Invalid reason. Use one of: ${[...REASONS].join(', ')}`)
  }

  const stripeReason =
    reasonRaw === 'duplicate' || reasonRaw === 'fraudulent'
      ? reasonRaw
      : 'requested_by_customer'

  const stripe = getStripe()
  const refund = await stripe.refunds.create({
    payment_intent: piId,
    amount: Math.round(amount * 100),
    reason: stripeReason,
    metadata: {
      order_id: order.id,
      admin_reason: reasonRaw,
      note: String(body.note || '').slice(0, 400),
    },
  })

  const newRefunded = Math.round((already + amount) * 100) / 100
  const fullyRefunded = newRefunded >= total - 0.001
  const noteLine = [
    order.admin_notes || '',
    `refund ${new Date().toISOString()} amount=${amount.toFixed(2)} id=${refund.id} reason=${reasonRaw}${body.note ? ` note=${String(body.note).slice(0, 200)}` : ''}`,
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 4000)

  const patch = {
    refunded_total: newRefunded,
    refund_reason: reasonRaw,
    stripe_payment_intent_id: piId,
    admin_notes: noteLine,
  }
  if (fullyRefunded) {
    patch.status = 'Cancelled'
  }

  const { data: updated, error: updErr } = await supabase
    .from('orders')
    .update(patch)
    .eq('id', order.id)
    .select('*')
    .single()

  if (updErr) throw updErr

  return {
    order: updated,
    refund: {
      id: refund.id,
      amount,
      currency: refund.currency,
      status: refund.status,
      remaining: Math.max(0, Math.round((total - newRefunded) * 100) / 100),
    },
  }
}
