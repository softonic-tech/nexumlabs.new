/**
 * Manual / backfill Nest order sync for already-paid storefront orders.
 * POST /api/payments/nest-sync  { order_id: "NX-..." }
 *
 * Protect with NEST_SYNC_SECRET header when set:
 *   X-Nest-Sync-Secret: <secret>
 */

import express from 'express'
import { z } from 'zod'
import { env } from '../config/env.js'
import { wrap, badRequest, AppError } from '../lib/errors.js'
import { getSupabase } from '../lib/supabase.js'
import { syncPaidOrderToNest } from './nest-order-sync.js'

const bodySchema = z.object({
  order_id: z.string().min(3),
})

export const nestSyncRouter = express.Router()

nestSyncRouter.post(
  '/nest-sync',
  wrap(async (req, res) => {
    const secret = env.NEST_SYNC_SECRET
    if (secret) {
      const got = req.headers['x-nest-sync-secret']
      if (got !== secret) {
        throw new AppError('Forbidden', { status: 403, code: 'forbidden' })
      }
    }

    const parsed = bodySchema.safeParse(req.body)
    if (!parsed.success) {
      throw badRequest('order_id is required')
    }

    const orderId = parsed.data.order_id
    const supabase = getSupabase()
    const { data: order, error } = await supabase
      .from('orders')
      .select('id, status, admin_notes')
      .eq('id', orderId)
      .maybeSingle()

    if (error) throw error
    if (!order) {
      throw new AppError('Storefront order not found', {
        status: 404,
        code: 'not_found',
      })
    }
    if (order.status === 'Awaiting payment') {
      throw badRequest(
        'Order is still awaiting payment — sync runs after Stripe succeeds',
        'not_paid',
      )
    }

    const piMatch = /stripe_payment_intent_id=(pi_[A-Za-z0-9_]+)/.exec(
      order.admin_notes || '',
    )
    const result = await syncPaidOrderToNest({
      orderId,
      paymentIntentId: piMatch?.[1] || null,
    })

    res.json(result)
  }),
)
