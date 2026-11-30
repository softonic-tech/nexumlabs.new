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
    supportNote: 'AU research peptides — verified purity, discreet shipping.',
    storefrontLive: true,
    comingSoonHeadline: 'COMING SOON',
    comingSoonBody:
      'Nexum Labs is preparing the next drop. Leave your email and we will notify you when the catalogue goes live.',
  },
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
    },
  }
}
