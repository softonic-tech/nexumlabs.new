import express from 'express'
import cors from 'cors'
import { env } from './config/env.js'
import { AppError } from './lib/errors.js'
import { stripeEnabled } from './payments/stripe-service.js'
import { stripeCheckoutRouter, stripeWebhookRouter } from './payments/routes.js'
import { nestSyncRouter } from './services/nest-sync-routes.js'
import { shippingRouter } from './shipping/routes.js'
import { sendcloudEnabled } from './shipping/sendcloud-client.js'

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)

  // Stripe webhook MUST use the raw body (before express.json).
  app.use('/payments', stripeWebhookRouter)

  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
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
      servicePoints: 'POST /api/shipping/service-points',
    })
  })

  // Pepnova-compatible path: POST /api/payments/stripe/payment-intent
  app.use('/api/payments', stripeCheckoutRouter)
  // Backfill: POST /api/payments/nest-sync { order_id }
  app.use('/api/payments', nestSyncRouter)

  // Nexum Labs SendCloud pickup points: POST /api/shipping/service-points
  app.use('/api/shipping', shippingRouter)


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
