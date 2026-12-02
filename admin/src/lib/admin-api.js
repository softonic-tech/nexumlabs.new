function apiBase() {
  const fromEnv = String(import.meta.env.VITE_API_URL || '')
    .trim()
    .replace(/\/$/, '')
  if (fromEnv) return fromEnv
  // Direct to Express in dev — Vite's proxy returns 431 with large Supabase JWT headers.
  if (import.meta.env.DEV) return 'http://localhost:4000'
  return 'http://localhost:4000'
}

/** Admin/partner calls hit Express on :4000 (not the Vite proxy — JWT headers are too large). */
export async function adminFetch(path, { token, headers, ...init } = {}) {
  const url = `${apiBase()}${path}`
  try {
    return await fetch(url, {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    })
  } catch (err) {
    if (err instanceof TypeError) {
      const hint =
        'Cannot reach the backend API. Start it with: cd backend && npm run dev (port 4000).'
      const error = new Error(hint)
      error.cause = err
      throw error
    }
    throw err
  }
}
