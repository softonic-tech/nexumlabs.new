import { z } from 'zod'
import { backendBase, json, parseBody, proxyJsonPost, CORS } from './lib/http.js'

const searchSchema = z.object({
  rateId: z.string().min(1),
  countryCode: z.string().trim().length(2),
  postalCode: z.string().trim().min(1).max(16),
  city: z.string().trim().min(1).max(120).nullable().optional().default(null),
})

async function searchLocal(body) {
  const { searchServicePointsForRate } = await import(
    '../backend/src/shipping/service-points.service.js'
  )
  const parsed = searchSchema.safeParse(body)
  if (!parsed.success) {
    const err = new Error(parsed.error.issues[0]?.message || 'Invalid service-point search')
    err.status = 400
    throw err
  }
  const { rateId, countryCode, postalCode, city } = parsed.data
  return searchServicePointsForRate({
    rateId,
    countryCode: countryCode.toUpperCase(),
    postalCode,
    city: city || null,
  })
}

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
  if (proxyBase) {
    await proxyJsonPost(req, res, `${proxyBase}/api/shipping/service-points`)
    return
  }

  try {
    const body = parseBody(req)
    const result = await searchLocal(body)
    json(res, 200, result)
  } catch (error) {
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500
    json(res, status, {
      error: error.message || 'Could not load pickup points.',
      code: error.code || 'server_error',
    })
  }
}