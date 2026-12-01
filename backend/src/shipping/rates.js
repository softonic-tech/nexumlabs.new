/**
 * Local shipping rates mapped to SendCloud carriers
 * (same idea as nexumlabs seed: customer price is ours, carrier comes from SendCloud).
 *
 * Carrier codes can be overridden via env:
 *   SENDCLOUD_CARRIER_PICKUP=inpost_es
 *   SENDCLOUD_CARRIER_UPS=ups
 *
 * Mondial Relay is not a shipping option on this Sendcloud account, so the
 * pickup rate searches InPost only — the same carrier Nest labels.
 */

function splitCarriers(value, fallback) {
  const raw = String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return raw.length ? raw : fallback
}

export function getShippingRates(env = process.env) {
  return [
    {
      id: 'pickup',
      name: 'InPost pickup point',
      eta: '3–5 days after dispatch',
      price: 8.95,
      deliveryType: 'SERVICE_POINT',
      carrierCodes: splitCarriers(env.SENDCLOUD_CARRIER_PICKUP, ['inpost_es']),
    },
    {
      id: 'ups',
      name: 'UPS pickup point',
      eta: '2–4 days after dispatch',
      price: 19.99,
      deliveryType: 'SERVICE_POINT',
      carrierCodes: splitCarriers(env.SENDCLOUD_CARRIER_UPS, ['ups']),
    },
  ]
}

export function findShippingRate(rateId, env = process.env) {
  return getShippingRates(env).find((rate) => rate.id === rateId) || null
}
