import { PDFDocument } from 'pdf-lib'
import { AppError } from '../lib/errors.js'
import { getSupabase } from '../lib/supabase.js'
import { optionCodeForOrder } from '../shipping/sendcloud-options.js'
import { createOrderLabel, labelPdfForShipment } from './labels.js'

const PAID = new Set(['Payment received', 'PAID', 'Processing', 'FULFILLING'])

const SKIP_TEXT = {
  NOT_PAID: 'Order is not paid or fulfilling',
  ALREADY_LABELLED: 'A label already exists — cancel it before generating another',
  RATE_NOT_MAPPED: 'Shipping method has no Sendcloud option for that country',
  NOT_FOUND: 'Order not found',
}

function carriesGoods(status) {
  const value = String(status || '').toLowerCase()
  return Boolean(value) && value !== 'failed' && value !== 'cancelled'
}

function skip(orderId, reason, message) {
  return { orderId, reason, message: message || SKIP_TEXT[reason] || reason }
}

export async function bulkCreateLabels(orderIds, options = {}) {
  const supabase = getSupabase()
  const { data: orders, error } = await supabase
    .from('orders')
    .select('id, status, shipping')
    .in('id', orderIds)
  if (error) throw error

  const { data: shipments, error: shipErr } = await supabase
    .from('shipments')
    .select('id, order_id, status')
    .in('order_id', orderIds)
  if (shipErr) throw shipErr

  const ordersById = new Map((orders || []).map((order) => [order.id, order]))
  const shipsByOrder = new Map()
  for (const shipment of shipments || []) {
    const list = shipsByOrder.get(shipment.order_id) || []
    list.push(shipment)
    shipsByOrder.set(shipment.order_id, list)
  }

  const accepted = []
  const skipped = []

  for (const orderId of orderIds) {
    const order = ordersById.get(orderId)
    if (!order) {
      skipped.push(skip(orderId, 'NOT_FOUND'))
      continue
    }
    const ships = shipsByOrder.get(orderId) || []
    if (ships.some((row) => carriesGoods(row.status))) {
      skipped.push(skip(orderId, 'ALREADY_LABELLED'))
      continue
    }
    if (!PAID.has(order.status)) {
      skipped.push(skip(orderId, 'NOT_PAID'))
      continue
    }
    if (!options.shippingOptionCode && !optionCodeForOrder(order.shipping || {})) {
      skipped.push(skip(orderId, 'RATE_NOT_MAPPED'))
      continue
    }
    try {
      const result = await createOrderLabel(orderId, options)
      if (result.failed) {
        skipped.push(skip(orderId, 'RATE_NOT_MAPPED', result.error || 'Carrier refused the label'))
      } else {
        accepted.push({
          orderId,
          reused: Boolean(result.reused),
          shipment: result.shipment || null,
        })
      }
    } catch (err) {
      skipped.push(skip(orderId, err.code === 'rate_not_mapped' ? 'RATE_NOT_MAPPED' : 'NOT_PAID', err.message))
    }
  }

  return { accepted, skipped }
}

export async function printLabelsPdf(orderIds) {
  const supabase = getSupabase()
  const { data: shipments, error } = await supabase
    .from('shipments')
    .select('id, order_id, status, sendcloud_parcel_id, created_at')
    .in('order_id', orderIds)
  if (error) throw error

  const merged = await PDFDocument.create()
  const skipped = []
  let count = 0

  for (const orderId of orderIds) {
    const shipment = (shipments || [])
      .filter((row) => row.order_id === orderId && carriesGoods(row.status) && row.sendcloud_parcel_id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
    if (!shipment) {
      skipped.push(orderId)
      continue
    }
    const pdf = await labelPdfForShipment(shipment.id)
    const doc = await PDFDocument.load(pdf)
    const pages = await merged.copyPages(doc, doc.getPageIndices())
    pages.forEach((page) => merged.addPage(page))
    count += 1
  }

  if (!count) {
    throw new AppError('No stored labels to print. Generate labels first.', {
      status: 409,
      code: 'label_not_available',
    })
  }

  const bytes = await merged.save()
  return { pdf: Buffer.from(bytes), count, skipped }
}
