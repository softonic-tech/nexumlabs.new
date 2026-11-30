import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isSupabaseConfigured = Boolean(url && key)

if (!isSupabaseConfigured) {
  console.warn(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY — copy .env.example to .env. Checkout will not be able to submit orders.',
  )
}

/** Auth-aware client (login, account, orders). */
export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

/**
 * Public client with no user session.
 * Shop catalogue / COAs / product images must work for guests and must not
 * fail when a stale login JWT is sitting in localStorage.
 */
export const supabasePublic = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'nexum-public-no-session',
      },
    })
  : null

export function isJwtExpiredError(error) {
  const message = String(error?.message || error || '').toLowerCase()
  const code = String(error?.code || '')
  return (
    code === 'PGRST303' ||
    message.includes('jwt expired') ||
    message.includes('invalid jwt')
  )
}

/** Drop a stale browser login so account flows recover cleanly. */
export async function clearExpiredAuthSession() {
  if (!supabase) return false
  try {
    const { data } = await supabase.auth.getSession()
    const session = data?.session
    if (!session) return false

    const expiresAtMs = (session.expires_at || 0) * 1000
    const stale = !expiresAtMs || expiresAtMs <= Date.now() + 15_000
    if (!stale) return false

    const { error } = await supabase.auth.refreshSession()
    if (error) {
      await supabase.auth.signOut({ scope: 'local' })
      return true
    }
    return false
  } catch {
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      /* ignore */
    }
    return true
  }
}
