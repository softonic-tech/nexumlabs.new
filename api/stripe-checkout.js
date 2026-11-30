const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function json(res, status, payload) {
  Object.entries(CORS).forEach(([key, value]) => res.setHeader(key, value))
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

function parseBody(req) {
  if (req.body == null || req.body === '') return {}
  if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body)
  return raw ? JSON.parse(raw) : {}
}

function siteOrigin(req) {
  const proto = req.headers['x-forwarded-proto'] || 'http'
  const host = req.headers['x-forwarded-host'] || req.headers.host
  if (host) return `${String(proto).split(',')[0].trim()}://${String(host).split(',')[0].trim()}`
  return 'http://localhost:5173'
}

function stripeKey(env) {
  return env.STRIPE_SECRET_KEY || env.STRIPE_SECRET || ''
}

async function stripeForm(env, path, params) {
  const key = stripeKey(env)
  if (!key) {
    const error = new Error('STRIPE_SECRET_KEY is not set.')
    error.status = 503
    throw error
  }
  const body = new URLSearchParams()
  Object.entries(params).forEach(([name, value]) => {
    if (value !== undefined && value !== null) body.append(name, String(value))
  })
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload?.error?.message || 'Stripe request failed.')
    error.status = response.status
    throw error
  }
  return payload
}

async function stripeGet(env, path) {
  const key = stripeKey(env)
  if (!key) {
    const error = new Error('STRIPE_SECRET_KEY is not set.')
    error.status = 503
    throw error
  }
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${key}` },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload?.error?.message || 'Stripe request failed.')
    error.status = response.status
    throw error
  }
  return payload
}

async function markOrderPaid(env, orderId) {
  const base = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  if (!base || !key || !orderId) return
  await fetch(`${base}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ status: 'Payment received', payment_method: 'stripe' }),
  })
}

function checkoutParams({ orderId, email, lines, origin }) {
  const params = {
    mode: 'payment',
    success_url: `${origin}/order/${encodeURIComponent(orderId)}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/checkout?cancelled=1`,
    customer_email: email,
    'metadata[order_id]': orderId,
    'payment_intent_data[metadata][order_id]': orderId,
  }
  lines.forEach((line, index) => {
    params[`line_items[${index}][quantity]`] = line.quantity
    params[`line_items[${index}][price_data][currency]`] = 'eur'
    params[`line_items[${index}][price_data][unit_amount]`] = line.unitAmountCents
    params[`line_items[${index}][price_data][product_data][name]`] = line.name.slice(0, 120)
  })
  return params
}

function validLines(lines) {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 40) return null
  const cleaned = []
  for (const line of lines) {
    const quantity = Math.floor(Number(line?.quantity))
    const unitAmountCents = Math.round(Number(line?.unitAmountCents))
    const name = String(line?.name || '').trim()
    if (!name || quantity < 1 || quantity > 99 || unitAmountCents < 1) return null
    cleaned.push({ name, quantity, unitAmountCents })
  }
  const total = cleaned.reduce((sum, line) => sum + line.unitAmountCents * line.quantity, 0)
  if (total < 50) return null
  return cleaned
}

export async function handleStripeCheckout(req, res, env) {
  if (req.method === 'OPTIONS') {
    json(res, 204, {})
    return
  }

  try {
    if (req.method === 'GET') {
      const url = new URL(req.url || '', 'http://localhost')
      const sessionId = url.searchParams.get('session_id') || ''
      if (!sessionId.startsWith('cs_')) {
        json(res, 400, { error: 'Missing Stripe session.' })
        return
      }
      const session = await stripeGet(env, `checkout/sessions/${encodeURIComponent(sessionId)}`)
      const paid = session.payment_status === 'paid'
      const orderId = session.metadata?.order_id || session.client_reference_id || ''
      if (paid && orderId) await markOrderPaid(env, orderId)
      json(res, 200, { paid, orderId, email: session.customer_email || session.customer_details?.email || '' })
      return
    }

    if (req.method !== 'POST') {
      json(res, 405, { error: 'Method not allowed.' })
      return
    }

    const body = parseBody(req)
    const orderId = String(body.orderId || '').trim()
    const email = String(body.email || '').trim()
    const lines = validLines(body.lines)
    if (!orderId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !lines) {
      json(res, 400, { error: 'Check the order details and try again.' })
      return
    }

    const session = await stripeForm(env, 'checkout/sessions', checkoutParams({
      orderId,
      email,
      lines,
      origin: siteOrigin(req),
    }))

    if (!session.url) {
      json(res, 502, { error: 'Stripe did not return a payment page.' })
      return
    }
    json(res, 200, { url: session.url })
  } catch (error) {
    json(res, error.status || 500, { error: error.message || 'Could not start payment.' })
  }
}
