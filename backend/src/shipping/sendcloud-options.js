/**
 * Sendcloud option codes from the Nest shipping plan (ES origin, 500 g).
 * Checkout snapshots the code; labels announce that code and refuse a
 * pickup point whose carrier does not match it.
 */

export const LABEL_PARCEL_WEIGHT_GRAMS = 500

export const INPOST_NATIONAL_OPTION = 'inpost_es:service_point,national_c2c'
export const INPOST_INTERNATIONAL_OPTION = 'inpost_es:service_point,international_c2c'
export const UPS_SERVICE_POINT_OPTION = 'ups:standard/service_point'

const INPOST_INTERNATIONAL_COUNTRIES = new Set(['PT', 'FR', 'DE', 'IT', 'NL', 'BE'])

const COUNTRY_NAMES = {
  SPAIN: 'ES',
  ESPANA: 'ES',
  FRANCE: 'FR',
  GERMANY: 'DE',
  DEUTSCHLAND: 'DE',
  PORTUGAL: 'PT',
  ITALY: 'IT',
  ITALIA: 'IT',
  NETHERLANDS: 'NL',
  NEDERLAND: 'NL',
  BELGIUM: 'BE',
  BELGIQUE: 'BE',
  IRELAND: 'IE',
  LUXEMBOURG: 'LU',
  AUSTRALIA: 'AU',
}

export function countryCode(shipping = {}) {
  const raw = String(shipping.country || shipping.countryCode || shipping.state || '').trim()
  if (!raw) return 'ES'
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase()
  const key = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
  return COUNTRY_NAMES[key] || ''
}

/** Nest rate mapping: InPost national in Spain, InPost international in the EU zone, UPS everywhere. */
export function optionCodeForMethod(method, country) {
  const code = String(method || '').toLowerCase()
  const destination = String(country || '').toUpperCase()
  if (code === 'ups') return UPS_SERVICE_POINT_OPTION
  if (code === 'pickup' || code === 'inpost') {
    if (destination === 'ES') return INPOST_NATIONAL_OPTION
    if (INPOST_INTERNATIONAL_COUNTRIES.has(destination)) return INPOST_INTERNATIONAL_OPTION
  }
  return ''
}

export function optionCodeForOrder(shipping = {}) {
  const stored = String(shipping.shippingOptionCode || '').trim()
  if (stored) return stored
  return optionCodeForMethod(shipping.method, countryCode(shipping))
}

/** `inpost_es:service_point,national_c2c` → `inpost_es`. */
export function carrierCodeForOption(optionCode) {
  const code = String(optionCode || '').trim()
  const carrier = code.split(':')[0]
  return carrier || ''
}

/**
 * First attempt uses the order id. Each failed or cancelled attempt gets a
 * suffix so Sendcloud does not hand back the previous shipment (409).
 */
export function externalReferenceFor(orderId, shipments = []) {
  const spent = shipments.filter((shipment) => {
    const status = String(shipment?.status || '').toLowerCase()
    return status === 'failed' || status === 'cancelled'
  }).length
  return spent === 0 ? String(orderId) : `${orderId}:${spent}`
}

/** House number at the end ("Calle Mayor 12") or the start ("12 Calle Mayor"). */
export function splitHouseNumber(line1) {
  const text = String(line1 || '').trim()
  const trailing = /^(.*?)[,\s]+(\d+\w*)$/.exec(text)
  if (trailing && trailing[1].trim()) {
    return { street: trailing[1].trim(), houseNumber: trailing[2] }
  }
  const leading = /^(\d+\w*)[,\s]+(.+)$/.exec(text)
  if (leading) return { street: leading[2].trim(), houseNumber: leading[1] }
  return { street: text, houseNumber: '' }
}
