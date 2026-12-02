import http from 'node:http'
import { createApp } from './app.js'
import { env } from './config/env.js'
import { stripeEnabled } from './payments/stripe-service.js'
import { sendcloudEnabled } from './shipping/sendcloud-client.js'

const app = createApp()

// Supabase access tokens are large. Node's default 16KB header cap closes the
// socket with no response, which the browser reports as "Failed to fetch".
const server = http.createServer({ maxHeaderSize: 128 * 1024 }, app)

server.listen(env.PORT, () => {
  console.log(`[backend] listening on http://localhost:${env.PORT}`)
  console.log(`[backend] stripe: ${stripeEnabled() ? 'yes' : 'NO'}`)
  console.log(`[backend] sendcloud: ${sendcloudEnabled() ? 'yes' : 'NO — set SENDCLOUD_PUBLIC_KEY + SENDCLOUD_SECRET_KEY'}`)
  console.log(`[backend] POST /api/payments/stripe/payment-intent`)
  console.log(`[backend] POST /payments/stripe/webhook`)
  console.log(`[backend] POST /webhooks/sendcloud`)
  console.log(`[backend] POST /api/shipping/service-points`)
})
