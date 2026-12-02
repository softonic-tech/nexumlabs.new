import { adminFetch } from './admin-api'

/** Create, update, or turn off a partner's admin email/password login. */
export async function savePartnerLogin({ token, id, enabled, email, password }) {
  const response = await adminFetch(`/api/admin/affiliates/${encodeURIComponent(id)}/login`, {
    method: 'POST',
    token,
    body: JSON.stringify({
      enabled: Boolean(enabled),
      email: String(email || '').trim(),
      password: password || '',
    }),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const msg =
      body.error ||
      body.message ||
      (response.status === 403
        ? 'Admin access required — your account must be in admin_users.'
        : response.status === 431
          ? 'Request headers too large — hard refresh and try again.'
          : `Could not save partner login (HTTP ${response.status})`)
    throw new Error(msg)
  }
  return body
}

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
