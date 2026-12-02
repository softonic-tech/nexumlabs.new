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

/**
 * Create or update the partner's Auth login and turn their dashboard on or off.
 * Password is required only when turning the dashboard on and no Auth user exists yet.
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

  const previousEmail = String(affiliate.email || '').trim().toLowerCase()
  let user = await findAuthUserByEmail(supabase, normalized)
  if (!user && previousEmail && previousEmail !== normalized) {
    user = await findAuthUserByEmail(supabase, previousEmail)
  }

  if (!user) {
    if (!pwd) throw badRequest('Set a password of at least 8 characters to create this login.')
    const { error: createError } = await supabase.auth.admin.createUser({
      email: normalized,
      password: pwd,
      email_confirm: true,
    })
    if (createError) throw badRequest(createError.message)
    user = { created: true }
  } else {
    const patch = { email: normalized, email_confirm: true }
    if (pwd) patch.password = pwd
    const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, patch)
    if (updateError) throw badRequest(updateError.message)
  }

  const { error: saveError } = await supabase
    .from('affiliates')
    .update({ email: normalized, login_enabled: true })
    .eq('id', affiliateId)
  if (saveError) throw saveError

  return {
    login_enabled: true,
    email: normalized,
    auth: user.created ? 'created' : pwd ? 'password-updated' : 'enabled',
  }
}
