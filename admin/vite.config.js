import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Always build from this package, even if Vercel cwd is the monorepo root. */
const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  root,
  plugins: [react()],
  resolve: {
    // If anything still reaches monorepo-root JS, resolve deps from admin/node_modules.
    alias: {
      '@supabase/supabase-js': path.join(root, 'node_modules/@supabase/supabase-js'),
    },
  },
  server: {
    port: 5174,
    // Unauthenticated dev helpers only. adminFetch uses http://localhost:4000 so Supabase JWTs
    // are not stripped by Vite (proxy + default header limits → 431).
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
  build: {
    outDir: path.join(root, 'dist'),
    emptyOutDir: true,
  },
})
