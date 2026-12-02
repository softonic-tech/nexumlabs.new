import express from 'express'
import { z } from 'zod'
import { wrap, badRequest } from '../lib/errors.js'
import { env } from '../config/env.js'
import { getShippingRates, quoteShipping } from './rates.js'
import { searchServicePointsForRate } from './service-points.service.js'
import { sendcloudEnabled } from './sendcloud-client.js'

const quoteSchema = z.object({
  countryCode: z.string().trim().length(2),
})

const searchSchema = z.object({
  rateId: z.string().min(1),
  countryCode: z.string().trim().length(2),
  postalCode: z.string().trim().min(1).max(16),
  city: z.string().trim().min(1).max(120).nullable().optional().default(null),
})

export const shippingRouter = express.Router()

shippingRouter.get(
  '/rates',
  wrap(async (_req, res) => {
    const allRates = await getShippingRates(env)
    res.json({
      sendcloud: sendcloudEnabled(),
      rates: allRates
        .filter((rate) => rate.enabled !== false)
        .map((rate) => ({
          id: rate.id,
          name: rate.name,
          eta: rate.eta,
          price: rate.price,
          deliveryType: rate.deliveryType,
        })),
    })
  }),
)

shippingRouter.post(
  '/quote',
  wrap(async (req, res) => {
    const parsed = quoteSchema.safeParse(req.body || {})
    if (!parsed.success) throw badRequest('Country code is required')
    const quote = await quoteShipping(parsed.data.countryCode, env)
    res.json({
      destinationServed: quote.destinationServed,
      zone: quote.zone,
      rates: quote.rates.map((rate) => ({
        id: rate.id,
        name: rate.name,
        eta: rate.eta,
        price: rate.price,
        deliveryType: rate.deliveryType,
      })),
    })
  }),
)

/**
 * POST /api/shipping/service-points
 * Body: { rateId, countryCode, postalCode, city? }
 * Response: { status, points[] } — same statuses as nexumlabs.
 */
shippingRouter.post(
  '/service-points',
  wrap(async (req, res) => {
    const parsed = searchSchema.safeParse(req.body)
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message || 'Invalid service-point search')
    }
    const { rateId, countryCode, postalCode, city } = parsed.data
    const result = await searchServicePointsForRate({
      rateId,
      countryCode: countryCode.toUpperCase(),
      postalCode,
      city: city || null,
    })
    res.json(result)
  }),
)
