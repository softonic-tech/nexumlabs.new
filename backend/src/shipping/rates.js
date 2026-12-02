/**
 * Shipping rates: customer-facing tariffs from site_settings, carrier codes from env.
 *
 * Carrier codes can be overridden via env:
 *   SENDCLOUD_CARRIER_PICKUP=inpost_es
 *   SENDCLOUD_CARRIER_UPS=ups
 */

import { getSupabase } from '../lib/supabase.js'

function splitCarriers(value, fallback) {
  const raw = String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return raw.length ? raw : fallback
}

export const DEFAULT_SHIPPING_RATES = [
  {
    id: 'pickup',
    name: 'InPost pickup point',
    eta: '3–5 days after dispatch',
    price: 8.95,
    deliveryType: 'SERVICE_POINT',
    enabled: true,
    carrierPreset: 'pickup',
  },
  {
    id: 'ups',
    name: 'UPS pickup point',
    eta: '2–4 days after dispatch',
    price: 19.99,
    deliveryType: 'SERVICE_POINT',
    enabled: true,
    carrierPreset: 'ups',
  },
]

const CACHE_TTL_MS = 30_000
let cached = null
let cachedAt = 0

function carrierCodesForPreset(preset, env) {
  if (preset === 'ups') return splitCarriers(env.SENDCLOUD_CARRIER_UPS, ['ups'])
  return splitCarriers(env.SENDCLOUD_CARRIER_PICKUP, ['inpost_es'])
}

function normalizeRate(rate, index, env) {
  const preset =
    rate.carrierPreset === 'ups' || rate.id === 'ups'
      ? 'ups'
      : 'pickup'
  const id =
    String(rate.id || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || `rate-${index + 1}`
  return {
    id,
    name: String(rate.name || id).trim() || id,
    eta: String(rate.eta || '').trim(),
    price: Math.max(0, Number(rate.price) || 0),
    deliveryType: 'SERVICE_POINT',
    enabled: rate.enabled !== false,
    carrierPreset: preset,
    carrierCodes: carrierCodesForPreset(preset, env),
  }
}

function withCarriers(rates, env) {
  return rates.map((rate, index) => normalizeRate(rate, index, env))
}

export function getDefaultShippingRates(env = process.env) {
  return withCarriers(DEFAULT_SHIPPING_RATES, env)
}

export async function getShippingRates(env = process.env, { force = false } = {}) {
  const now = Date.now()
  if (!force && cached && now - cachedAt < CACHE_TTL_MS) {
    return cached
  }

  try {
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('site_settings')
      .select('shipping')
      .limit(1)
      .maybeSingle()
    if (error) throw error
    const rates = data?.shipping?.rates
    if (Array.isArray(rates) && rates.length) {
      cached = withCarriers(rates, env)
      cachedAt = now
      return cached
    }
  } catch {
    /* fall through to defaults */
  }

  cached = getDefaultShippingRates(env)
  cachedAt = now
  return cached
}

export async function findShippingRate(rateId, env = process.env) {
  const rates = await getShippingRates(env)
  return rates.find((rate) => rate.id === rateId) || null
}

export async function quoteShipping(countryCode, env = process.env) {
  const code = String(countryCode || '').trim().toUpperCase()
  let shipping = null
  try {
    const supabase = getSupabase()
    const { data, error } = await supabase.from('site_settings').select('shipping').limit(1).maybeSingle()
    if (error) throw error
    shipping = data?.shipping || null
  } catch {
    shipping = null
  }

  const zones = (Array.isArray(shipping?.zones) ? shipping.zones : [])
    .filter((zone) => !zone.deletedAt)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0))

  if (zones.length) {
    const zone = zones.find((item) =>
      (item.countryCodes || []).map((value) => String(value).toUpperCase()).includes(code),
    )
    if (!zone) return { destinationServed: false, zone: null, rates: [] }
    const rates = (zone.rates || [])
      .filter((rate) => rate.isActive !== false && !rate.deletedAt)
      .map((rate, index) => normalizeRate(rate, index, env))
      .filter((rate) => rate.enabled !== false)
    return { destinationServed: true, zone: zone.name || null, rates }
  }

  const rates = (await getShippingRates(env)).filter((rate) => rate.enabled !== false)
  return { destinationServed: true, zone: null, rates }
}

/** Clear cache after admin updates (optional). */
export function clearShippingRatesCache() {
  cached = null
  cachedAt = 0
}
