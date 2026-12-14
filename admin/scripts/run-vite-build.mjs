#!/usr/bin/env node
/**
 * Force Vite to run with admin/ as cwd + config, so monorepo-root Vercel
 * builds still resolve @supabase/supabase-js from admin/node_modules.
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const viteBin = path.join(adminRoot, 'node_modules', 'vite', 'bin', 'vite.js')
const config = path.join(adminRoot, 'vite.config.js')

const result = spawnSync(
  process.execPath,
  [viteBin, 'build', '--config', config],
  { cwd: adminRoot, stdio: 'inherit', env: process.env },
)

process.exit(result.status ?? 1)
