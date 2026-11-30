/**
 * Local / alternate entry. Vercel uses api/index.js via vercel.json rewrites.
 * Keeping this export helps `vercel` Express detection and local smoke tests.
 */
import { createApp } from './src/app.js'

export default createApp()
