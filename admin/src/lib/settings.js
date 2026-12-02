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

export const DEFAULT_SETTINGS = {
  bank: {
    accountName: '',
    payId: '',
  },
  promo: {
    code: 'NEXUM15',
    percent: 15,
  },
  shipping: {
    freeThreshold: 150,
    freeBacThreshold: 300,
    rates: structuredClone(DEFAULT_SHIPPING_RATES),
    zones: [],
  },
  points: {
    perDollar: 2,
  },
  social: {
    instagram: '',
    facebook: '',
    tiktok: '',
    youtube: '',
    x: '',
  },
  contact: {
    email: 'soporte@nexumlabs.eu',
    phone: '',
  },
  site: {
    tagline:
      'Precision, purity and uncompromising standards. Shipped across Europe.',
    supportNote: 'EU research peptides — verified purity, discreet shipping.',
    storefrontLive: true,
    comingSoonHeadline: 'COMING SOON',
    comingSoonBody:
      'Nexum Labs is preparing the next drop. Leave your email and we will notify you when the catalogue goes live.',
  },
}

function normalizeRates(rates) {
  const source = Array.isArray(rates) && rates.length ? rates : DEFAULT_SHIPPING_RATES
  return source.map((rate, index) => {
    const preset =
      rate.carrierPreset === 'ups' || rate.id === 'ups'
        ? 'ups'
        : rate.carrierPreset === 'pickup' || rate.id === 'pickup'
          ? 'pickup'
          : rate.carrierPreset === 'ups'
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
      deliveryType: rate.deliveryType === 'SERVICE_POINT' ? 'SERVICE_POINT' : 'SERVICE_POINT',
      enabled: rate.enabled !== false,
      carrierPreset: preset === 'ups' ? 'ups' : 'pickup',
    }
  })
}

export function mergeSettings(row) {
  if (!row) return structuredClone(DEFAULT_SETTINGS)
  return {
    bank: { ...DEFAULT_SETTINGS.bank, ...(row.bank || {}) },
    promo: {
      ...DEFAULT_SETTINGS.promo,
      ...(row.promo || {}),
      percent: Number(row.promo?.percent ?? DEFAULT_SETTINGS.promo.percent),
    },
    shipping: {
      ...DEFAULT_SETTINGS.shipping,
      ...(row.shipping || {}),
      freeThreshold: Number(
        row.shipping?.freeThreshold ?? DEFAULT_SETTINGS.shipping.freeThreshold,
      ),
      freeBacThreshold: Number(
        row.shipping?.freeBacThreshold ??
          DEFAULT_SETTINGS.shipping.freeBacThreshold,
      ),
      rates: normalizeRates(row.shipping?.rates),
      zones: Array.isArray(row.shipping?.zones) ? row.shipping.zones : [],
    },
    points: {
      ...DEFAULT_SETTINGS.points,
      ...(row.points || {}),
      perDollar: Number(
        row.points?.perDollar ?? DEFAULT_SETTINGS.points.perDollar,
      ),
    },
    social: { ...DEFAULT_SETTINGS.social, ...(row.social || {}) },
    contact: { ...DEFAULT_SETTINGS.contact, ...(row.contact || {}) },
    site: {
      ...DEFAULT_SETTINGS.site,
      ...(row.site || {}),
      storefrontLive:
        row.site?.storefrontLive ?? DEFAULT_SETTINGS.site.storefrontLive,
      comingSoonHeadline:
        row.site?.comingSoonHeadline ?? DEFAULT_SETTINGS.site.comingSoonHeadline,
      comingSoonBody:
        row.site?.comingSoonBody ?? DEFAULT_SETTINGS.site.comingSoonBody,
    },
  }
}
