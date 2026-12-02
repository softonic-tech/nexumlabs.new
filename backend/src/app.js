import express from 'express'
import cors from 'cors'
import { env } from './config/env.js'
import { AppError } from './lib/errors.js'
import { stripeEnabled } from './payments/stripe-service.js'
import { stripeCheckoutRouter, stripeWebhookRouter } from './payments/routes.js'
import { nestSyncRouter } from './services/nest-sync-routes.js'
import { shippingRouter } from './shipping/routes.js'
import { sendcloudWebhookRouter } from './shipping/sendcloud-webhook.js'
import { adminRouter } from './admin/routes.js'
import { partnerRouter } from './partner/routes.js'
import { sendcloudEnabled } from './shipping/sendcloud-client.js'

/** Always allowed in production, even if CORS_ORIGIN is only localhost. */
const PRODUCTION_ORIGINS = [
  'https://nexum-labs.eu',
  'https://www.nexum-labs.eu',
  'https://admin.nexum-labs.eu',
]

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)

  // Stripe webhook MUST use the raw body (before express.json).
  app.use('/payments', stripeWebhookRouter)
  // Sendcloud parcel status → Preparing / Shipped / Received
  app.use('/webhooks/sendcloud', sendcloudWebhookRouter)
  app.use('/api/webhooks/sendcloud', sendcloudWebhookRouter)

  const allowedOrigins = [
    ...new Set([
      ...PRODUCTION_ORIGINS,
      ...env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
    ]),
  ]
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
        // Admin Vite often lands on 5174–5176. Those requests must reach this API
        // directly — proxying them through Vite rejects the Supabase bearer token.
        if (
          env.NODE_ENV !== 'production' &&
          /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
        ) {
          return callback(null, true)
        }
        return callback(null, false)
      },
      credentials: true,
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Idempotency-Key',
        'X-Requested-With',
      ],
      exposedHeaders: ['x-labels-count', 'x-labels-skipped', 'Content-Disposition'],
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      stripe: stripeEnabled(),
      sendcloud: sendcloudEnabled(),
      service: 'nexumlabs-backend',
      envValid: env._envValid !== false,
      ...(env._envErrors ? { envErrors: env._envErrors } : {}),
    })
  })

  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      service: 'nexumlabs-backend',
      health: '/health',
      paymentIntent: 'POST /api/payments/stripe/payment-intent',
      webhook: 'POST /payments/stripe/webhook',
      sendcloudWebhook: 'POST /webhooks/sendcloud',
      servicePoints: 'POST /api/shipping/service-points',
    })
  })

  // Pepnova-compatible path: POST /api/payments/stripe/payment-intent
  app.use('/api/payments', stripeCheckoutRouter)
  // Backfill: POST /api/payments/nest-sync { order_id }
  app.use('/api/payments', nestSyncRouter)

  // Nexum Labs SendCloud pickup points: POST /api/shipping/service-points
  app.use('/api/shipping', shippingRouter)

  // Admin label creation: POST /api/admin/orders/:id/labels
  app.use('/api/admin', adminRouter)
  // Influencer dashboard: GET /api/partner/me
  app.use('/api/partner', partnerRouter)

  app.use((err, _req, res, _next) => {
    const status = err instanceof AppError ? err.status : 500
    const code = err instanceof AppError ? err.code : 'server_error'
    if (status >= 500) console.error(err)
    res.status(status).json({
      error: err.message || 'Server error',
      code,
    })
  })

  return app
}
