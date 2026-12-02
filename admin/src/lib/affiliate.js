/** Public shop origin used for influencer invite links. */
export function storefrontOrigin() {
  const fromEnv = String(import.meta.env.VITE_STOREFRONT_URL || '')
    .trim()
    .replace(/\/$/, '')
  if (fromEnv) return fromEnv
  return 'https://nexumlabs.eu'
}

/** Full shareable checkout attribution URL: https://shop/?ref=code */
export function affiliateRefUrl(code) {
  const clean = String(code || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
  if (!clean) return storefrontOrigin()
  return `${storefrontOrigin()}/?ref=${encodeURIComponent(clean)}`
}
