import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    // Unauthenticated dev helpers only. adminFetch uses http://localhost:4000 so Supabase JWTs
    // are not stripped by Vite (proxy + default header limits → 431).
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
