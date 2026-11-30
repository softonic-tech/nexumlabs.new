export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

export function json(res, status, payload) {
  Object.entries(CORS).forEach(([key, value]) => res.setHeader(key, value))
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

export function parseBody(req) {
  if (req.body == null || req.body === '') return {}
  if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body)
  return raw ? JSON.parse(raw) : {}
}

export function backendBase(env = process.env) {
  return String(env.BACKEND_URL || env.VITE_STRIPE_API_URL || '')
    .trim()
    .replace(/\/$/, '')
}

/** Proxy the request body to a Node backend (split Vercel project). */
export async function proxyJsonPost(req, res, targetUrl) {
  const body = req.method === 'POST' ? JSON.stringify(parseBody(req)) : undefined
  const upstream = await fetch(targetUrl, {
    method: req.method,
    headers: {
      'Content-Type': 'application/json',
      ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}),
    },
    body,
  })
  const data = await upstream.json().catch(() => ({}))
  json(res, upstream.status, data)
}