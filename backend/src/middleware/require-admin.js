import { getSupabase } from '../lib/supabase.js'
import { AppError } from '../lib/errors.js'

/**
 * Require a valid Supabase Auth JWT belonging to an admin_users row.
 * Expects: Authorization: Bearer <access_token>
 */
export async function requireAdmin(req, _res, next) {
  try {
    const header = req.headers.authorization || ''
    const match = /^Bearer\s+(.+)$/i.exec(header)
    if (!match) {
      throw new AppError('Missing admin authorization', {
        status: 401,
        code: 'unauthorized',
      })
    }

    const token = match[1].trim()
    const supabase = getSupabase()
    const { data: authData, error: authError } = await supabase.auth.getUser(token)
    if (authError || !authData?.user) {
      throw new AppError('Invalid or expired session', {
        status: 401,
        code: 'unauthorized',
      })
    }

    const user = authData.user
    const email = String(user.email || '').toLowerCase()
    const { data: admin, error: adminError } = await supabase
      .from('admin_users')
      .select('id, email, user_id')
      .or(`user_id.eq.${user.id},email.ilike.${email}`)
      .maybeSingle()

    if (adminError) throw adminError
    if (!admin) {
      throw new AppError('Not authorised as admin', {
        status: 403,
        code: 'forbidden',
      })
    }

    req.admin = { user, admin }
    next()
  } catch (err) {
    next(err)
  }
}
