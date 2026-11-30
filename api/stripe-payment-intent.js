import { backendBase, json, proxyJsonPost, CORS } from './lib/http.js'

/**
 * Checkout PaymentIntent — proxied to the Node backend when BACKEND_URL is set.
 * Locally Vite proxies /api/payments → localhost:4000 instead of this route.
 */
export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    Object.entries(CORS).forEach(([key, value]) => res.setHeader(key, value))
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method !== 'POST') {
    json(res, 405, { error: 'POST only' })
    return
  }

  const proxyBase = backendBase()
  if (!proxyBase) {
    json(res, 503, {
      error:
        'Payments API is not configured. Set BACKEND_URL to your deployed Node backend, or run the backend locally.',
      code: 'backend_not_configured',
    })
    return
  }

  await proxyJsonPost(req, res, `${proxyBase}/api/payments/stripe/payment-intent`)
}