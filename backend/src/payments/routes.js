/**
 * Stripe payment routes — Pepnova-compatible.
 *
 * POST /api/payments/stripe/payment-intent
 *   Creates a pending Order + Stripe PaymentIntent.
 *   Returns { client_secret, payment_intent_id, order_number, order_id }.
 *
 * POST /payments/stripe/webhook
 *   Stripe webhook (raw body). Mount BEFORE express.json().
 */

import express from 'express'
import { z } from 'zod'
import { wrap, badRequest } from '../lib/errors.js'
import { logger } from '../lib/logger.js'
import { createPaymentIntentOrder } from '../services/checkout.service.js'
import {
  dispatchWebhookEvent,
  stripeEnabled,
  verifyWebhook,
} from './stripe-service.js'

const cartItemSchema = z.object({
  product_id: z.string().optional(),
  dosage_id: z.string().optional(),
  name: z.string(),
  dosage: z.string().optional().default(''),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive(),
  is_free: z.boolean().optional().default(false),
  is_preorder: z.boolean().optional().default(false),
})

const createSessionSchema = z.object({
  customer_email: z.string().email(),
  customer_first_name: z.string().min(1),
  customer_last_name: z.string().min(1),
  customer_phone: z.string().optional().default(''),
  shipping_address: z.string().min(1),
  shipping_line1: z.string().optional(),
  shipping_line2: z.string().optional().default(''),
  shipping_suburb: z.string().min(1),
  shipping_state: z.string().min(1),
  shipping_country: z.string().optional(),
  shipping_postcode: z.string().min(1),
  shipping_method: z.string().min(1),
  shipping_method_label: z.string().optional(),
  service_point_id: z.string().optional().nullable(),
  service_point_name: z.string().optional().nullable(),
  service_point_address: z.string().optional().nullable(),
  shipping_cost: z.number().nonnegative(),
  subtotal: z.number().nonnegative(),
  discount_amount: z.number().nonnegative().optional().default(0),
  points_redeemed: z.number().int().nonnegative().optional().default(0),
  total: z.number().nonnegative(),
  currency: z.enum(['gbp', 'eur', 'usd']).optional().default('eur'),
  age_verified: z.boolean().optional().default(false),
  customer_notes: z.string().optional().default(''),
  affiliate_code: z.string().nullable().optional(),
  user_id: z.string().nullable().optional(),
  items: z.array(cartItemSchema).min(1),
  is_preorder: z.boolean().optional().default(false),
})

export const stripeCheckoutRouter = express.Router()

stripeCheckoutRouter.post(
  '/stripe/payment-intent',
  wrap(async (req, res) => {
    if (!stripeEnabled()) {
      throw badRequest('Stripe is not configured on the server', 'stripe_disabled')
    }
    const parsed = createSessionSchema.safeParse(req.body)
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || 'Invalid checkout payload')
    }
    const result = await createPaymentIntentOrder(parsed.data)
    res.json(result)
  }),
)

export const stripeWebhookRouter = express.Router()

stripeWebhookRouter.post(
  '/stripe/webhook',
  // Prefer raw bytes for Stripe signatures. On Vercel the platform may already
  // provide a Buffer/string; express.raw still helps for local Express.
  express.raw({ type: 'application/json', limit: '1mb' }),
  async (req, res) => {
    if (!stripeEnabled()) {
      return res.status(503).json({ error: 'stripe_disabled' })
    }
    const signature = req.headers['stripe-signature']
    if (!signature) return res.status(400).send('Missing Stripe-Signature header')

    let event
    try {
      // Vercel sometimes exposes the unparsed body as rawBody
      const payload = req.rawBody ?? req.body
      event = verifyWebhook(payload, signature)
    } catch (err) {
      logger.warn({ err: err.message }, 'Stripe webhook signature verification failed')
      return res.status(400).send(`Webhook Error: ${err.message}`)
    }

    try {
      await dispatchWebhookEvent(event)
      res.json({ received: true })
    } catch (err) {
      logger.error(
        { err: err.message, type: event.type, id: event.id },
        'Stripe webhook handler failed',
      )
      res.status(500).json({ error: 'handler_error', message: err.message })
    }
  },
)
