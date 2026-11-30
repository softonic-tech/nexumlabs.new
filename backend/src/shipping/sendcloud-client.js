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

async function requestJson({ method, path, query }) {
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
        Accept: 'application/json',
      },
      signal: controller.signal,
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      const detail =
        payload?.errors?.[0]?.detail ||
        payload?.errors?.[0]?.title ||
        payload?.error ||
        `SendCloud HTTP ${response.status}`
      const error = new Error(detail)
      error.status = response.status
      error.code = payload?.errors?.[0]?.code || 'sendcloud_error'
      throw error
    }
    return payload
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
    isExpired: Boolean(raw.is_expired),
  }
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
    const body = await requestJson({ method: 'GET', path: '/service-points', query })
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
