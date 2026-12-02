const STORAGE_KEY = 'nexum.affiliate.ref'

export function captureAffiliateRefFromLocation(search = window.location.search) {
  try {
    const params = new URLSearchParams(search)
    const raw = params.get('ref') || params.get('affiliate') || params.get('aff')
    const code = String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
    if (!code) return getAffiliateRef()
    localStorage.setItem(STORAGE_KEY, code)
    return code
  } catch {
    return ''
  }
}

export function getAffiliateRef() {
  try {
    return String(localStorage.getItem(STORAGE_KEY) || '').trim().toLowerCase()
  } catch {
    return ''
  }
}
