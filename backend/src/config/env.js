import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { z } from 'zod'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../../.env') })
dotenv.config({ path: path.resolve(here, '../../../.env') })

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  SITE_URL: z.string().default('http://localhost:5173'),

  SUPABASE_URL: z.string().optional().default(''),
  // New secret key (sb_secret_...) — preferred
  SUPABASE_SECRET_KEY: z.string().optional().default(''),
  // Legacy service_role JWT — still accepted
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  // Allow reading the Vite-prefixed URL from the monorepo root .env
  VITE_SUPABASE_URL: z.string().optional().default(''),

  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  STRIPE_CURRENCY: z.string().length(3).default('eur'),
  STRIPE_EUR_RATE: z.coerce.number().positive().default(1),
  STRIPE_USD_RATE: z.coerce.number().positive().default(1.08),
  STRIPE_GBP_RATE: z.coerce.number().positive().default(0.86),

  // SendCloud (service points / pickup) — independent of Stripe
  SENDCLOUD_PUBLIC_KEY: z.string().optional().default(''),
  SENDCLOUD_SECRET_KEY: z.string().optional().default(''),
  SENDCLOUD_BASE_URL: z.string().optional().default('https://panel.sendcloud.sc/api/v3'),
  SENDCLOUD_TIMEOUT_MS: z.coerce.number().positive().default(10000),
  SENDCLOUD_CARRIER_PICKUP: z.string().optional().default('inpost_es,mondial_relay'),
  SENDCLOUD_CARRIER_UPS: z.string().optional().default('ups'),

  // After Stripe marks a Vite order paid, mirror it into Nest `order` tables
  NEST_ORDER_SYNC_ENABLED: z
    .string()
    .optional()
    .default('true')
    .transform((v) => !['0', 'false', 'no', 'off'].includes(String(v).toLowerCase())),
  // Optional shared secret for POST /api/payments/nest-sync (backfill)
  NEST_SYNC_SECRET: z.string().optional().default(''),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

const data = parsed.data

export const env = {
  ...data,
  SUPABASE_URL: data.SUPABASE_URL || data.VITE_SUPABASE_URL || '',
  // Prefer new sb_secret_… key; fall back to legacy service_role JWT
  SUPABASE_SERVICE_ROLE_KEY: data.SUPABASE_SECRET_KEY || data.SUPABASE_SERVICE_ROLE_KEY || '',
}
