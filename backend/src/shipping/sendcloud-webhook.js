/**
 * Sendcloud parcel_status_changed → order status (Maya flow):
 *   Paid (Stripe) → Preparing (label) → Shipped → Received (pickup/delivered)
 *
 * DB values stay compatible with existing enum:
 *   Payment received | Processing | Shipped | Delivered
 */

import crypto from 'node:crypto'
import express from 'express'
import { env } from '../config/env.js'
import { getSupabase } from '../lib/supabase.js'
import { logger } from '../lib/logger.js'

const RANK = {
  'Awaiting payment': 0,
  AWAITING_PAYMENT: 0,
  PENDING: 0,
  'Payment received': 1,
  PAID: 1,
  Processing: 2,
  FULFILLING: 2,
  Shipped: 3,
  SHIPPED: 3,
  Delivered: 4,
  DELIVERED: 4,
}

/** Sendcloud status id → our DB status (legacy integration webhook). */
const STATUS_ID_MAP = {
  // Announced / ready
  1: 'Processing', // Ready to send
  91: 'Processing', // Being announced
  92: 'Processing', // Announced to carrier
  999: 'Processing', // No label
  // In transit / shipped
  3: 'Shipped', // En route to sorting center
  4: 'Shipped', // Delivery delayed
  5: 'Shipped', // Sorted
  6: 'Shipped', // Not sorted
  7: 'Shipped', // Being sorted
  15: 'Shipped', // Sorted machine
  22: 'Shipped', // Shipment picked up by driver
  80: 'Shipped', // Parcel en route
  // At pickup / delivered = Received
  11: 'Delivered', // Delivered
  12: 'Delivered', // Awaiting customer pickup
  13: 'Delivered', // Delivered at neighbours
  93: 'Delivered', // Parcel at sorting center (sometimes terminal for PUDO)
}

function messageToStatus(message = '') {
  const text = String(message).toLowerCase()
  if (!text) return null
  if (
    /delivered|awaiting customer pickup|at.{0,20}(parcel|pickup|service).{0,20}point|collected by customer|ready for pickup|recibido|entregado/.test(
      text,
    )
  ) {
    return 'Delivered'
  }
  if (
    /in transit|en route|sorted|shipped|picked up|out for delivery|on the way|left warehouse|announced to carrier/.test(
      text,
    )
  ) {
    return 'Shipped'
  }
  if (/ready to send|being announced|announced|label/.test(text)) {
    return 'Processing'
  }
  return null
}

export function mapSendcloudParcelToOrderStatus(parcel) {
  if (!parcel) return null
  const status = parcel.status || {}
  const byId = STATUS_ID_MAP[Number(status.id)]
  if (byId) return byId
  return messageToStatus(status.message || status.parent_status || '')
}

function webhookSecret() {
  return String(env.SENDCLOUD_WEBHOOK_SECRET || env.SENDCLOUD_SECRET_KEY || '').trim()
}

export function verifySendcloudSignature(rawBody, signatureHeader) {
  const secret = webhookSecret()
  if (!secret) return { ok: false, reason: 'sendcloud_webhook_secret_missing' }
  const received = String(signatureHeader || '').trim()
  if (!received) return { ok: false, reason: 'missing_signature' }
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ''), 'utf8')
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(received, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'bad_signature' }
  }
  return { ok: true }
}

function extractParcel(body) {
  if (!body || typeof body !== 'object') return null
  if (body.parcel) return body.parcel
  if (body.data?.parcel) return body.data.parcel
  if (body.id && (body.status || body.tracking_number)) return body
  return null
}

async function findOrderIdForParcel(supabase, parcel) {
  const parcelId = parcel.id != null ? String(parcel.id) : ''
  const tracking = String(parcel.tracking_number || '').trim()
  const orderNumber = String(parcel.order_number || parcel.external_reference || '').trim()

  if (parcelId) {
    const { data } = await supabase
      .from('shipments')
      .select('order_id')
      .eq('sendcloud_parcel_id', parcelId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (data?.order_id) return data.order_id
  }

  if (tracking) {
    const { data } = await supabase
      .from('shipments')
      .select('order_id')
      .eq('tracking_number', tracking)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (data?.order_id) return data.order_id
  }

  if (orderNumber) {
    const { data } = await supabase.from('orders').select('id').eq('id', orderNumber).maybeSingle()
    if (data?.id) return data.id
  }

  return null
}

function shouldAdvance(current, next) {
  const from = RANK[current] ?? -1
  const to = RANK[next] ?? -1
  return to > from
}

export async function applySendcloudParcelStatus(parcel) {
  const nextStatus = mapSendcloudParcelToOrderStatus(parcel)
  if (!nextStatus) {
    return { ok: true, skipped: 'unmapped_status', status: parcel?.status }
  }

  const supabase = getSupabase()
  const orderId = await findOrderIdForParcel(supabase, parcel)
  if (!orderId) {
    logger.warn({ parcel_id: parcel?.id, tracking: parcel?.tracking_number }, 'Sendcloud webhook: order not found')
    return { ok: true, skipped: 'order_not_found' }
  }

  const { data: order, error } = await supabase
    .from('orders')
    .select('id, status')
    .eq('id', orderId)
    .maybeSingle()
  if (error) throw error
  if (!order) return { ok: true, skipped: 'order_missing' }

  if (['Cancelled', 'CANCELLED', 'REFUNDED', 'FAILED'].includes(order.status)) {
    return { ok: true, skipped: 'terminal_order', order_id: orderId }
  }

  if (!shouldAdvance(order.status, nextStatus)) {
    return {
      ok: true,
      skipped: 'no_advance',
      order_id: orderId,
      current: order.status,
      next: nextStatus,
    }
  }

  const { error: updErr } = await supabase.from('orders').update({ status: nextStatus }).eq('id', orderId)
  if (updErr) throw updErr

  if (parcel.id != null || parcel.tracking_number) {
    const shipmentPatch = {
      status: nextStatus === 'Delivered' ? 'delivered' : nextStatus === 'Shipped' ? 'shipped' : 'labelled',
    }
    if (parcel.tracking_number) shipmentPatch.tracking_number = parcel.tracking_number
    if (parcel.tracking_url) shipmentPatch.tracking_url = parcel.tracking_url

    let q = supabase.from('shipments').update(shipmentPatch)
    if (parcel.id != null) q = q.eq('sendcloud_parcel_id', String(parcel.id))
    else q = q.eq('order_id', orderId)
    await q
  }

  logger.info(
    { order_id: orderId, from: order.status, to: nextStatus, parcel_id: parcel.id },
    'Sendcloud webhook updated order status',
  )
  return { ok: true, order_id: orderId, from: order.status, to: nextStatus }
}

export const sendcloudWebhookRouter = express.Router()

sendcloudWebhookRouter.post(
  '/',
  express.raw({ type: '*/*', limit: '1mb' }),
  async (req, res) => {
    try {
      const raw = req.rawBody ?? req.body
      const signature = req.headers['sendcloud-signature']
      const verified = verifySendcloudSignature(raw, signature)
      if (!verified.ok) {
        logger.warn({ reason: verified.reason }, 'Sendcloud webhook signature failed')
        return res.status(401).json({ error: verified.reason })
      }

      let body
      try {
        body = JSON.parse(Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw || '{}'))
      } catch {
        return res.status(400).json({ error: 'invalid_json' })
      }

      const parcel = extractParcel(body)
      if (!parcel) {
        return res.status(200).json({ ok: true, skipped: 'no_parcel' })
      }

      const result = await applySendcloudParcelStatus(parcel)
      return res.status(200).json(result)
    } catch (err) {
      logger.error({ err: err.message }, 'Sendcloud webhook handler failed')
      return res.status(500).json({ error: 'handler_error', message: err.message })
    }
  },
)
