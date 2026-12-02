import { getSupabase } from '../lib/supabase.js'
import { AppError, badRequest } from '../lib/errors.js'

async function findAuthUserByEmail(supabase, email) {
  const target = email.toLowerCase()
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    const users = data?.users || []
    const found = users.find((user) => String(user.email || '').toLowerCase() === target)
    if (found) return found
    if (users.length < 1000) return null
  }
  return null
}

async function upsertAuthPassword(supabase, email, password) {
  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (!createError) {
    return { created: true, id: created.user?.id }
  }

  const msg = String(createError.message || '')
  if (!/already|registered|exists|duplicate/i.test(msg)) {
    throw badRequest(createError.message || 'Could not create Auth user')
  }

  let user = await findAuthUserByEmail(supabase, email)
  if (!user) throw badRequest('Login account exists but could not be updated — try a different email.')

  const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
    email,
    password,
    email_confirm: true,
  })
  if (updateError) throw badRequest(updateError.message)
  return { created: false, id: user.id }
}

/**
 * Create or update the partner's Auth login and turn their dashboard on or off.
 */
export async function setAffiliateLogin(affiliateId, { enabled, email, password }) {
  const supabase = getSupabase()
  const normalized = String(email || '').trim().toLowerCase()
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw badRequest('Enter a valid login email')
  }

  const { data: affiliate, error: loadError } = await supabase
    .from('affiliates')
    .select('id, email, login_enabled, deleted_at')
    .eq('id', affiliateId)
    .maybeSingle()
  if (loadError) throw loadError
  if (!affiliate || affiliate.deleted_at) {
    throw new AppError('Affiliate not found', { status: 404, code: 'not_found' })
  }

  const pwd = String(password || '').trim()
  if (pwd && pwd.length < 8) {
    throw badRequest('Password must be at least 8 characters')
  }

  if (!enabled) {
    const { error } = await supabase
      .from('affiliates')
      .update({ email: normalized, login_enabled: false })
      .eq('id', affiliateId)
    if (error) throw error
    return { login_enabled: false, email: normalized, auth: 'disabled' }
  }

  let authResult = { created: false, passwordSet: false }
  if (pwd) {
    authResult = { ...(await upsertAuthPassword(supabase, normalized, pwd)), passwordSet: true }
  } else {
    const existing =
      (await findAuthUserByEmail(supabase, normalized)) ||
      (affiliate.email &&
        affiliate.email.toLowerCase() !== normalized &&
        (await findAuthUserByEmail(supabase, affiliate.email)))
    if (!existing) {
      throw badRequest('Set a password of at least 8 characters to create this login.')
    }
    if (normalized !== String(existing.email || '').toLowerCase()) {
      const { error: updateError } = await supabase.auth.admin.updateUserById(existing.id, {
        email: normalized,
        email_confirm: true,
      })
      if (updateError) throw badRequest(updateError.message)
    }
  }

  const { error: saveError } = await supabase
    .from('affiliates')
    .update({ email: normalized, login_enabled: true })
    .eq('id', affiliateId)
  if (saveError) throw saveError

  return {
    login_enabled: true,
    email: normalized,
    auth: authResult.created
      ? 'created'
      : authResult.passwordSet
        ? 'password-updated'
        : 'enabled',
  }
}