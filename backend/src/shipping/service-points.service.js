import { env } from '../config/env.js'
import { logger } from '../lib/logger.js'
import { findShippingRate } from './rates.js'
import { searchServicePoints, sendcloudEnabled } from './sendcloud-client.js'

const SEARCH_LIMIT = 20
const SEARCH_RADIUS_METERS = 10_000
const WIDENED_RADIUS_METERS = 25_000
const CACHE_TTL_MS = 5 * 60 * 1000
const CACHE_MAX = 200

const cache = new Map()

function cacheKey(carrierCodes, { countryCode, postalCode, city }) {
  const normalise = (value) => String(value || '').trim().replace(/\s+/g, ' ').toUpperCase()
  return [carrierCodes.join(','), countryCode.toUpperCase(), normalise(postalCode), city ? normalise(city) : ''].join('|')
}

function readCache(key) {
  const entry = cache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key)
    return null
  }
  return entry.response
}

function writeCache(key, response) {
  cache.delete(key)
  while (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next()
    if (oldest.done) break
    cache.delete(oldest.value)
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, response })
}

function toPublicPoint(point) {
  return {
    id: point.id,
    name: point.name,
    shopType: point.shopType,
    street: point.street,
    houseNumber: point.houseNumber,
    postalCode: point.postalCode,
    city: point.city,
    countryCode: point.countryCode,
    carrierCode: point.carrierCode,
    distanceMeters: point.distanceMeters,
    openingHours: point.openingHours,
  }
}

/**
 * Same contract as nexumlabs: always 200 with a status the UI can render.
 */
export async function searchServicePointsForRate({ rateId, countryCode, postalCode, city = null }) {
  const rate = await findShippingRate(rateId, env)
  if (!rate) {
    const error = new Error('Shipping method not available')
    error.status = 404
    error.code = 'method_unavailable'
    throw error
  }
  if (rate.deliveryType !== 'SERVICE_POINT') {
    const error = new Error('This shipping method does not use pickup points')
    error.status = 400
    error.code = 'service_point_not_allowed'
    throw error
  }
  if (!sendcloudEnabled()) {
    return { status: 'UNAVAILABLE', points: [] }
  }

  const carrierCodes = rate.carrierCodes || []
  if (!carrierCodes.length) {
    logger.warn({ rateId }, 'Pickup rate has no carrier codes')
    return { status: 'UNAVAILABLE', points: [] }
  }

  const key = cacheKey(carrierCodes, { countryCode, postalCode, city })
  const cached = readCache(key)
  if (cached) return cached

  const base = {
    countryCode,
    carrierCodes,
    postalCode,
    city: city || undefined,
    limit: SEARCH_LIMIT,
  }

  try {
    let result = await searchServicePoints({ ...base, radiusMeters: SEARCH_RADIUS_METERS })
    if (result.geocodingStatus === 'not_found') {
      const response = { status: 'ADDRESS_NOT_FOUND', points: [] }
      writeCache(key, response)
      return response
    }

    let points = result.points.map(toPublicPoint)
    if (!points.length && result.geocodingStatus === 'matched') {
      result = await searchServicePoints({ ...base, radiusMeters: WIDENED_RADIUS_METERS })
      points = result.points.map(toPublicPoint)
    }

    const response = points.length
      ? { status: 'OK', points }
      : { status: 'NONE_NEARBY', points: [] }
    writeCache(key, response)
    return response
  } catch (err) {
    logger.warn({ err: err.message, rateId, countryCode }, 'Service-point search unavailable')
    return { status: 'UNAVAILABLE', points: [] }
  }
}
