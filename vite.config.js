import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { handleOrderEmail } from './api/order-email.js'
import { handleStripeCheckout } from './api/stripe-checkout.js'

function collectBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function attachOrderEmailApi(server, env) {
  server.middlewares.use(async (req, res, next) => {
    const path = req.url?.split('?')[0]
    const runtimeEnv = { ...process.env, ...env }
    if (path === '/api/stripe-checkout') {
      const body = req.method === 'GET' || req.method === 'OPTIONS' ? '' : await collectBody(req)
      await handleStripeCheckout({ method: req.method, url: req.url, body, headers: req.headers }, res, runtimeEnv)
      return
    }
    if (path !== '/api/order-email') return next()

    const body = await collectBody(req)
    await handleOrderEmail({ method: req.method, body, headers: req.headers }, res, runtimeEnv)
  })
}

function orderEmailDevPlugin(env) {
  return {
    name: 'order-email-api',
    configureServer(server) {
      attachOrderEmailApi(server, env)
    },
    configurePreviewServer(server) {
      attachOrderEmailApi(server, env)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const nexumTarget = (env.VITE_NEXUM_API_URL || 'https://api.nexumlabs.eu').replace(/\/$/, '')
  const stripeBackend = (env.VITE_STRIPE_API_URL || 'http://localhost:4000').replace(/\/$/, '')
  return {
    plugins: [react(), orderEmailDevPlugin(env)],
    server: {
      proxy: {
        '/api/nexum': {
          target: nexumTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/nexum/, ''),
        },
        // Node backend (Stripe payments + SendCloud shipping)
        '/api/payments': {
          target: stripeBackend,
          changeOrigin: true,
        },
        '/api/shipping': {
          target: stripeBackend,
          changeOrigin: true,
        },
        '/payments/stripe': {
          target: stripeBackend,
          changeOrigin: true,
        },
      },
    },
    preview: {
      proxy: {
        '/api/nexum': {
          target: nexumTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/nexum/, ''),
        },
        '/api/payments': {
          target: stripeBackend,
          changeOrigin: true,
        },
        '/api/shipping': {
          target: stripeBackend,
          changeOrigin: true,
        },
        '/payments/stripe': {
          target: stripeBackend,
          changeOrigin: true,
        },
      },
    },
  }
});
