import express from 'express'
import { getSupabase } from '../lib/supabase.js'
import { AppError, wrap } from '../lib/errors.js'

const PAID = ['Payment received', 'PAID', 'Processing', 'FULFILLING', 'Shipped', 'Delivered']

function bearerToken(req) {
  const header = req.headers.authorization || ''
  const match = /^Bearer\s+(.+)$/i.exec(header)
  return match ? match[1].trim() : ''
}

async function requireUser(req, _res, next) {
  try {
    const token = bearerToken(req)
    if (!token) {
      throw new AppError('Missing authorization', { status: 401, code: 'unauthorized' })
    }
    const supabase = getSupabase()
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data?.user?.email) {
      throw new AppError('Invalid or expired session', { status: 401, code: 'unauthorized' })
    }
    req.user = data.user
    next()
  } catch (err) {
    next(err)
  }
}

export const partnerRouter = express.Router()
partnerRouter.use(requireUser)

/** Partner dashboard payload. Uses the service role so login does not depend on RLS. */
partnerRouter.get(
  '/me',
  wrap(async (req, res) => {
    const email = String(req.user.email || '').trim().toLowerCase()
    const supabase = getSupabase()
    const { data: affiliate, error } = await supabase
      .from('affiliates')
      .select('id, name, email, code, country, social_handle, commission_bps, login_enabled')
      .eq('email', email)
      .is('deleted_at', null)
      .eq('login_enabled', true)
      .maybeSingle()

    if (error) throw error
    if (!affiliate) {
      throw new AppError('No partner access for this account', { status: 403, code: 'forbidden' })
    }

    const [{ data: orders }, { data: links }] = await Promise.all([
      supabase
        .from('orders')
        .select('id, total, status, created_at')
        .eq('affiliate_code', affiliate.code)
        .order('created_at', { ascending: false }),
      supabase
        .from('affiliate_links')
        .select('slug')
        .eq('affiliate_id', affiliate.id)
        .is('deleted_at', null),
    ])

    res.json({
      affiliate,
      orders: orders || [],
      links: links || [],
      paidStatuses: PAID,
    })
  }),
)
