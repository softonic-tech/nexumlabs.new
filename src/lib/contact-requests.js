import { isSupabaseConfigured, supabasePublic } from './supabase'

/**
 * Persist a storefront contact form submission for the admin inbox.
 * Best-effort — never blocks the customer-facing success path.
 */
export async function saveContactRequest({
  name,
  email,
  message,
  locale,
  source = 'contact_page',
}) {
  if (!isSupabaseConfigured || !supabasePublic) {
    return { ok: false, error: 'Supabase is not configured' }
  }

  const row = {
    name: String(name || '').trim().slice(0, 120),
    email: String(email || '').trim().toLowerCase().slice(0, 254),
    message: String(message || '').trim().slice(0, 5000),
    status: 'new',
    source: String(source || 'contact_page').slice(0, 60),
    locale: locale ? String(locale).slice(0, 12) : null,
    user_agent:
      typeof navigator !== 'undefined'
        ? String(navigator.userAgent || '').slice(0, 400)
        : null,
  }

  if (!row.name || !row.email || !row.message) {
    return { ok: false, error: 'Name, email, and message are required.' }
  }

  // No `.select()` — anon can INSERT but cannot SELECT (admin-only read).
  const { error } = await supabasePublic.from('contact_requests').insert(row)

  if (error) {
    console.warn('[contact] save failed', error.message)
    return { ok: false, error: error.message }
  }

  return { ok: true }
}
