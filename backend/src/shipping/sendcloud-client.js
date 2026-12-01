/**
 * Minimal SendCloud v3 client — service points only
 * (ported from nexumlabs apps/api fulfilment/sendcloud.client).
 */

import { env } from '../config/env.js'
import { logger } from '../lib/logger.js'

const DEFAULT_BASE = 'https://panel.sendcloud.sc/api/v3'
const DEFAULT_TIMEOUT_MS = 10_000

export function sendcloudEnabled() {
  return Boolean(env.SENDCLOUD_PUBLIC_KEY && env.SENDCLOUD_SECRET_KEY)
}

function authHeader() {
  const token = Buffer.from(`${env.SENDCLOUD_PUBLIC_KEY}:${env.SENDCLOUD_SECRET_KEY}`).toString('base64')
  return `Basic ${token}`
}

function baseUrl() {
  return String(env.SENDCLOUD_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '')
}

async function sendcloudFetch({ method, path, query, body, accept = 'application/json' }) {
  if (!sendcloudEnabled()) {
    const error = new Error('SendCloud is not configured')
    error.code = 'sendcloud_disabled'
    error.status = 503
    throw error
  }

  const url = new URL(`${baseUrl()}${path}`)
  for (const [key, value] of query || []) {
    url.searchParams.append(key, value)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), env.SENDCLOUD_TIMEOUT_MS || DEFAULT_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: authHeader(),
        Accept: accept,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
    const buffer = Buffer.from(await response.arrayBuffer())
    return { status: response.status, contentType: response.headers.get('content-type') || '', buffer }
  } catch (err) {
    if (err.name === 'AbortError') {
      const error = new Error('SendCloud request timed out')
      error.status = 504
      error.code = 'sendcloud_timeout'
      throw error
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

function errorFromPayload(status, payload) {
  const detail =
    payload?.errors?.[0]?.detail ||
    payload?.errors?.[0]?.title ||
    payload?.error?.message ||
    payload?.error ||
    `SendCloud HTTP ${status}`
  const error = new Error(typeof detail === 'string' ? detail : 'SendCloud request failed')
  error.status = status >= 400 ? status : 502
  error.code = payload?.errors?.[0]?.code || 'sendcloud_error'
  return error
}

async function requestJson({ method, path, query, body, allowStatuses = [] }) {
  const raw = await sendcloudFetch({ method, path, query, body })
  const payload = raw.buffer.length ? JSON.parse(raw.buffer.toString('utf8') || '{}') : {}
  if (!raw.status || (raw.status >= 400 && !allowStatuses.includes(raw.status))) {
    throw errorFromPayload(raw.status, payload)
  }
  return { status: raw.status, payload }
}

function toClock(raw) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(raw || '').trim())
  if (!match) return null
  return `${match[1].padStart(2, '0')}:${match[2]}`
}

function toShifts(shifts) {
  if (!Array.isArray(shifts)) return null
  const mapped = []
  for (const shift of shifts) {
    const from = toClock(shift?.start_time ?? shift?.start)
    const to = toClock(shift?.end_time ?? shift?.end)
    if (from && to) mapped.push({ from, to })
  }
  return mapped.length ? mapped : null
}

function toOpeningHours(openingTimes = {}) {
  return {
    monday: toShifts(openingTimes.monday),
    tuesday: toShifts(openingTimes.tuesday),
    wednesday: toShifts(openingTimes.wednesday),
    thursday: toShifts(openingTimes.thursday),
    friday: toShifts(openingTimes.friday),
    saturday: toShifts(openingTimes.saturday),
    sunday: toShifts(openingTimes.sunday),
  }
}

function toShopType(raw) {
  const allowed = ['servicepoint', 'locker', 'post_office']
  return allowed.includes(raw) ? raw : 'other'
}

function mapPoint(raw) {
  const address = raw.address || {}
  const carrier = raw.carrier || {}
  return {
    id: String(raw.id),
    name: String(raw.name || '').slice(0, 120) || 'Pickup point',
    shopType: toShopType(raw.general_shop_type),
    street: String(address.street || '').slice(0, 200),
    houseNumber: String(address.house_number || '').slice(0, 32),
    postalCode: String(address.postal_code || '').slice(0, 20),
    city: String(address.city || '').slice(0, 120),
    countryCode: String(address.country_code || '').toUpperCase(),
    distanceMeters:
      raw.distance == null || Number.isNaN(Number(raw.distance))
        ? null
        : Math.max(0, Math.round(Number(raw.distance))),
    openingHours: toOpeningHours(raw.opening_times || {}),
    carrierCode: carrier.code || null,
    carrierServicePointId: raw.carrier_service_point_id || null,
    isExpired: Boolean(raw.is_expired),
  }
}

function shipmentFromPayload(payload) {
  const shipment = payload?.data && !Array.isArray(payload.data) ? payload.data : payload
  const parcel = shipment?.parcels?.[0] || null
  const errorDetail =
    shipment?.errors?.[0]?.detail ||
    shipment?.errors?.[0]?.title ||
    parcel?.status?.message ||
    null
  return {
    id: shipment?.id == null ? null : String(shipment.id),
    parcelId: parcel?.id == null ? null : String(parcel.id),
    trackingNumber: parcel?.tracking_number || null,
    trackingUrl: parcel?.tracking_url || null,
    statusCode: parcel?.status?.code || null,
    errorDetail,
    failed: parcel?.status?.code === 'ANNOUNCEMENT_FAILED' || Boolean(shipment?.errors?.length),
  }
}

/**
 * POST /shipments/announce — buys a label and returns the shipment id.
 * A 409 means this external reference already has a shipment; that body is reused.
 */
export async function announceShipment(input) {
  const recipient = input.recipient
  const body = {
    from_address: { sender_address_id: Number(input.senderAddressId) || input.senderAddressId },
    to_address: {
      name: recipient.name,
      address_line_1: recipient.addressLine1,
      house_number: recipient.houseNumber || '',
      address_line_2: recipient.addressLine2 || '',
      postal_code: recipient.postalCode,
      city: recipient.city,
      country_code: recipient.countryCode,
      email: recipient.email,
      phone_number: recipient.phoneNumber || '',
    },
    ship_with: {
      type: 'shipping_option_code',
      properties: { shipping_option_code: input.shippingOptionCode },
    },
    parcels: [{ weight: { value: String(input.weightGrams), unit: 'g' } }],
    order_number: input.orderNumber,
    external_reference_id: input.externalReferenceId,
  }
  if (input.totalOrderPrice?.value && input.totalOrderPrice?.currency) {
    body.total_order_price = {
      value: String(input.totalOrderPrice.value),
      currency: String(input.totalOrderPrice.currency).toUpperCase(),
    }
  }
  if (input.servicePointId) {
    body.to_service_point = { id: String(input.servicePointId) }
  }

  const { status, payload } = await requestJson({
    method: 'POST',
    path: '/shipments/announce',
    body,
    allowStatuses: [409],
  })
  return { ...shipmentFromPayload(payload), reused: status === 409 }
}

/** GET /service-points/:id — carrier and address for one point. */
export async function getServicePoint(id) {
  const { payload } = await requestJson({
    method: 'GET',
    path: `/service-points/${encodeURIComponent(id)}`,
  })
  const raw = payload?.data && !Array.isArray(payload.data) ? payload.data : payload
  return mapPoint(raw || {})
}

/** GET /parcels/:id/documents/label — raw PDF bytes. */
export async function downloadParcelLabel(parcelId) {
  const raw = await sendcloudFetch({
    method: 'GET',
    path: `/parcels/${encodeURIComponent(parcelId)}/documents/label`,
    query: [['paper_size', 'A6']],
    accept: 'application/pdf',
  })
  if (raw.status >= 400) {
    let payload = {}
    try {
      payload = JSON.parse(raw.buffer.toString('utf8') || '{}')
    } catch {
      payload = {}
    }
    throw errorFromPayload(raw.status, payload)
  }
  return raw.buffer
}

/**
 * GET /service-points — nearby points for one or more carriers.
 */
export async function searchServicePoints({
  countryCode,
  carrierCodes,
  postalCode,
  city,
  radiusMeters = 10000,
  limit = 20,
}) {
  const query = [
    ['country_code', String(countryCode).toUpperCase()],
    ['address_postal_code', String(postalCode).trim()],
    ['radius', String(radiusMeters)],
    ['limit', String(limit)],
  ]
  for (const code of carrierCodes) {
    query.push(['carrier_code', code])
  }
  if (city) query.push(['address_city', String(city).trim()])

  try {
    const { payload: body } = await requestJson({ method: 'GET', path: '/service-points', query })
    const results = body?.data?.results || body?.results || []
    return {
      geocodingStatus: body?.data?.geocoding?.status || body?.geocoding?.status || null,
      points: results.map(mapPoint).filter((p) => !p.isExpired),
    }
  } catch (err) {
    logger.warn({ err: err.message, status: err.status }, 'SendCloud service-points search failed')
    throw err
  }
}
