/**
 * Apply admin/supabase/contact-requests.sql using DATABASE_URL if present.
 * Falls back to printing the SQL path when no Postgres URL is configured.
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'

function loadEnv(p) {
  if (!existsSync(p)) return {}
  const out = {}
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/)
    if (!m) continue
    out[m[1].trim()] = m[2].trim().replace(/^['"]|['"]$/g, '')
  }
  return out
}

const root = resolve('D:/PersonalProject/nexumlabs.new')
const backend = loadEnv(resolve(root, 'backend/.env'))
const nest = existsSync(resolve('D:/PersonalProject/nexumlabs/.env'))
  ? loadEnv(resolve('D:/PersonalProject/nexumlabs/.env'))
  : {}
const dbUrl =
  backend.DATABASE_URL ||
  nest.DATABASE_URL ||
  process.env.DATABASE_URL ||
  ''

const sqlPath = resolve(root, 'admin/supabase/contact-requests.sql')
const sql = readFileSync(sqlPath, 'utf8')

if (!dbUrl) {
  console.error('No DATABASE_URL found. Run admin/supabase/contact-requests.sql in the Supabase SQL editor.')
  process.exit(2)
}

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
const client = new pg.Client({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
})
await client.connect()
try {
  await client.query(sql)
  console.log('Applied contact_requests schema')
} finally {
  await client.end()
}
