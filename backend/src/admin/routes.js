import express from 'express'
import { z } from 'zod'
import { wrap, badRequest } from '../lib/errors.js'
import { requireAdmin } from '../middleware/require-admin.js'
import { createOrderLabel, labelPdfForShipment } from './labels.js'
import { bulkCreateLabels, printLabelsPdf } from './bulk-labels.js'
import { syncViteProductToNest } from '../services/nest-product-sync.js'
import { setAffiliateLogin } from './partner-login.js'

const labelBody = z.object({
  weightGrams: z.coerce.number().int().positive().max(30000).optional(),
  shippingOptionCode: z.string().trim().max(120).optional(),
})

const bulkLabelBody = z.object({
  orderIds: z.array(z.string().trim().min(1).max(80)).min(1).max(100),
  weightGrams: z.coerce.number().int().positive().max(30000).optional(),
  shippingOptionCode: z.string().trim().max(120).optional(),
})

const printLabelBody = z.object({
  orderIds: z.array(z.string().trim().min(1).max(80)).min(1).max(200),
})

const partnerLoginBody = z.object({
  enabled: z.boolean(),
  email: z.string().trim().email().max(200),
  password: z.string().max(72).optional(),
})

const idempotency = new Map()

export const adminRouter = express.Router()
adminRouter.use(requireAdmin)

adminRouter.post(
  '/orders/:id/labels',
  wrap(async (req, res) => {
    const parsed = labelBody.safeParse(req.body || {})
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message || 'Invalid label request')
    const result = await createOrderLabel(req.params.id, parsed.data)
    res.status(result.failed ? 422 : result.reused ? 200 : 201).json(result)
  }),
)

adminRouter.post(
  '/labels/bulk',
  wrap(async (req, res) => {
    const parsed = bulkLabelBody.safeParse(req.body || {})
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message || 'Invalid bulk label request')
    const key = String(req.get('Idempotency-Key') || '').trim()
    if (key && idempotency.has(key)) {
      res.status(202).json(idempotency.get(key))
      return
    }
    const { orderIds, weightGrams, shippingOptionCode } = parsed.data
    const options = {}
    if (weightGrams != null) options.weightGrams = weightGrams
    if (shippingOptionCode) options.shippingOptionCode = shippingOptionCode
    const result = await bulkCreateLabels(orderIds, options)
    if (key) idempotency.set(key, result)
    res.status(202).json(result)
  }),
)

adminRouter.post(
  '/labels/print',
  wrap(async (req, res) => {
    const parsed = printLabelBody.safeParse(req.body || {})
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message || 'Invalid print request')
    const { pdf, count, skipped } = await printLabelsPdf(parsed.data.orderIds)
    const stamp = new Date().toISOString().slice(0, 10)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="etiquetas-${stamp}.pdf"`)
    res.setHeader('x-labels-count', String(count))
    res.setHeader('x-labels-skipped', skipped.join(','))
    res.send(pdf)
  }),
)

/** Push a Vite admin product into Nest tables used by nexumlabs.eu. */
adminRouter.post(
  '/products/:id/nest-sync',
  wrap(async (req, res) => {
    const result = await syncViteProductToNest(req.params.id)
    if (!result.synced) {
      res.status(422).json(result)
      return
    }
    res.status(result.created ? 201 : 200).json(result)
  }),
)

adminRouter.post(
  '/affiliates/:id/login',
  wrap(async (req, res) => {
    const parsed = partnerLoginBody.safeParse(req.body || {})
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message || 'Invalid partner login')
    const result = await setAffiliateLogin(req.params.id, parsed.data)
    res.json(result)
  }),
)

adminRouter.get(
  '/shipments/:id/label',
  wrap(async (req, res) => {
    const pdf = await labelPdfForShipment(req.params.id)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="label-${req.params.id}.pdf"`)
    res.send(Buffer.from(pdf))
  }),
)
