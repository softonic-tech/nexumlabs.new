import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { z } from 'zod'

try {
  const here = path.dirname(fileURLToPath(import.meta.url))
  dotenv.config({ path: path.resolve(here, '../../.env') })
  dotenv.config({ path: path.resolve(here, '../../../.env') })
} catch {
  // Vercel bundles may not resolve local .env paths — use process.env only.
}

/** Treat "" as missing so Zod defaults apply (common on Vercel empty overrides). */
function emptyToUndefined(value) {
  if (value === '' || value == null) return undefined
  return value
}

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  SITE_URL: z.string().default('http://localhost:5173'),

  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_SECRET_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  VITE_SUPABASE_URL: z.string().optional().default(''),

  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  STRIPE_CURRENCY: z.string().length(3).default('eur'),
  STRIPE_EUR_RATE: z.coerce.number().positive().default(1),
  STRIPE_USD_RATE: z.coerce.number().positive().default(1.08),
  STRIPE_GBP_RATE: z.coerce.number().positive().default(0.86),

  SENDCLOUD_PUBLIC_KEY: z.string().optional().default(''),
  SENDCLOUD_SECRET_KEY: z.string().optional().default(''),
  SENDCLOUD_BASE_URL: z
    .string()
    .optional()
    .default('https://panel.sendcloud.sc/api/v3'),
  SENDCLOUD_TIMEOUT_MS: z.coerce.number().positive().default(10000),
  SENDCLOUD_CARRIER_PICKUP: z.string().optional().default('inpost_es'),
  SENDCLOUD_CARRIER_UPS: z.string().optional().default('ups'),
  SENDCLOUD_SENDER_ADDRESS_ID: z.string().optional().default(''),
  SENDCLOUD_SHIPPING_OPTION_CODE: z.string().optional().default(''),
  /** Optional dedicated webhook HMAC secret; falls back to SENDCLOUD_SECRET_KEY. */
  SENDCLOUD_WEBHOOK_SECRET: z.string().optional().default(''),

  NEST_ORDER_SYNC_ENABLED: z
    .string()
    .optional()
    .default('true')
    .transform((v) => !['0', 'false', 'no', 'off'].includes(String(v).toLowerCase())),
  NEST_SYNC_SECRET: z.string().optional().default(''),
})

const raw = Object.fromEntries(
  Object.entries(process.env).map(([key, value]) => [key, emptyToUndefined(value)]),
)

const parsed = envSchema.safeParse(raw)
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors)
  // Do NOT process.exit on Vercel — that yields FUNCTION_INVOCATION_FAILED with no body.
  // Fall back to safe defaults so /health can still report misconfiguration.
}

const data = parsed.success
  ? parsed.data
  : envSchema.parse({
      NODE_ENV: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    })

export const env = {
  ...data,
  SUPABASE_URL: data.SUPABASE_URL || data.VITE_SUPABASE_URL || '',
  SUPABASE_SERVICE_ROLE_KEY: data.SUPABASE_SECRET_KEY || data.SUPABASE_SERVICE_ROLE_KEY || '',
  _envValid: parsed.success,
  _envErrors: parsed.success ? null : parsed.error.flatten().fieldErrors,
}
