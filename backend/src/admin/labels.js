import { env } from '../config/env.js'
import { AppError, badRequest } from '../lib/errors.js'
import { getSupabase } from '../lib/supabase.js'
import {
  announceShipment,
  downloadParcelLabel,
  getServicePoint,
  sendcloudEnabled,
} from '../shipping/sendcloud-client.js'
import {
  LABEL_PARCEL_WEIGHT_GRAMS,
  carrierCodeForOption,
  countryCode,
  externalReferenceFor,
  optionCodeForOrder,
  splitHouseNumber,
} from '../shipping/sendcloud-options.js'

const LABEL_READY = new Set(['Payment received', 'PAID', 'Processing', 'FULFILLING'])
const ACTIVE_SHIPMENT = new Set(['pending', 'labelled', 'in_transit'])

export async function createOrderLabel(orderId, body = {}) {
  if (!sendcloudEnabled()) {
    throw new AppError('Sendcloud is not configured', { status: 503, code: 'sendcloud_disabled' })
  }
  if (!env.SENDCLOUD_SENDER_ADDRESS_ID) {
    throw new AppError('Set SENDCLOUD_SENDER_ADDRESS_ID before creating labels', {
      status: 503,
      code: 'sendcloud_sender_missing',
    })
  }

  const supabase = getSupabase()
  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle()
  if (error) throw error
  if (!order) throw new AppError('Order not found', { status: 404, code: 'not_found' })
  if (!LABEL_READY.has(order.status)) {
    throw badRequest('Labels can be created once the order is paid', 'order_not_paid')
  }

  const { data: history, error: historyError } = await supabase
    .from('shipments')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false })
  if (historyError) throw historyError
  const rows = history || []
  const existing = rows.find(
    (row) => ACTIVE_SHIPMENT.has(row.status) && row.sendcloud_shipment_id,
  )
  if (existing) return { shipment: existing, reused: true }

  const shipping = order.shipping || {}
  const option =
    String(body.shippingOptionCode || '').trim() || optionCodeForOrder(shipping)
  if (!option) {
    throw badRequest(
      'This shipping method has no Sendcloud option for that country. Ship it by hand.',
      'rate_not_mapped',
    )
  }

  const servicePointId = shipping.servicePointId || null
  if (servicePointId) {
    let point
    try {
      point = await getServicePoint(servicePointId)
    } catch {
      throw badRequest('Pickup point is not available', 'service_point_unavailable')
    }
    const expected = carrierCodeForOption(option)
    if (!point?.carrierCode || point.carrierCode !== expected) {
      throw badRequest(
        `Pickup point carrier is ${point?.carrierCode || 'unknown'}. This method ships with ${expected}.`,
        'service_point_carrier_mismatch',
      )
    }
  }

  const weightGrams = Math.min(
    30000,
    Math.max(1, Math.round(Number(body.weightGrams) || LABEL_PARCEL_WEIGHT_GRAMS)),
  )
  const address = splitHouseNumber(shipping.line1 || shipping.address)
  const externalReferenceId = externalReferenceFor(order.id, rows)

  let announced
  try {
    announced = await announceShipment({
      senderAddressId: env.SENDCLOUD_SENDER_ADDRESS_ID,
      shippingOptionCode: option,
      weightGrams,
      orderNumber: order.id,
      externalReferenceId,
      servicePointId,
      totalOrderPrice: {
        value: Number(order.total || 0).toFixed(2),
        currency: String(env.STRIPE_CURRENCY || 'eur').toUpperCase(),
      },
      recipient: {
        name: order.customer_name || 'Customer',
        addressLine1: address.street || shipping.line1 || 'Address',
        houseNumber: shipping.houseNumber || address.houseNumber,
        addressLine2: shipping.line2 || '',
        postalCode: shipping.postcode || '',
        city: shipping.suburb || shipping.city || shipping.state || '',
        countryCode: countryCode(shipping),
        email: order.customer_email,
        phoneNumber: order.customer_phone || shipping.phone || '',
      },
    })
  } catch (err) {
    await supabase.from('shipments').insert({
      order_id: order.id,
      status: 'failed',
      shipping_option_code: option,
      weight_grams: weightGrams,
      failure_reason: err.message,
    })
    throw new AppError(err.message || 'Sendcloud label failed', {
      status: err.status && err.status < 500 ? err.status : 502,
      code: err.code || 'sendcloud_error',
    })
  }

  const failed = announced.failed || !announced.id
  const row = {
    order_id: order.id,
    status: failed ? 'failed' : 'labelled',
    provider: 'sendcloud',
    sendcloud_shipment_id: announced.id,
    sendcloud_parcel_id: announced.parcelId,
    tracking_number: announced.trackingNumber,
    tracking_url: announced.trackingUrl,
    shipping_option_code: option,
    weight_grams: weightGrams,
    failure_reason: failed ? announced.errorDetail || '' : '',
  }
  const { data: saved, error: insertError } = await supabase
    .from('shipments')
    .insert(row)
    .select('*')
    .single()
  if (insertError) throw insertError

  if (!failed && (order.status === 'Payment received' || order.status === 'PAID')) {
    await supabase.from('orders').update({ status: 'Processing' }).eq('id', order.id)
  }

  return {
    shipment: saved,
    reused: announced.reused,
    failed,
    error: failed ? announced.errorDetail || 'Carrier refused the label' : null,
  }
}

export async function labelPdfForShipment(shipmentId) {
  const supabase = getSupabase()
  const { data: shipment, error } = await supabase
    .from('shipments')
    .select('id, sendcloud_parcel_id, status')
    .eq('id', shipmentId)
    .maybeSingle()
  if (error) throw error
  if (!shipment) throw new AppError('Shipment not found', { status: 404, code: 'not_found' })
  if (!shipment.sendcloud_parcel_id) {
    throw badRequest('This shipment has no parcel id yet', 'parcel_missing')
  }
  const pdf = await downloadParcelLabel(shipment.sendcloud_parcel_id)
  return pdf
}
