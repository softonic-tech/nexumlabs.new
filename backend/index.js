/**
 * Vercel serverless entry — export the Express app (no app.listen).
 * Local: still use `npm run dev` → src/server.js
 */
import { createApp } from './src/app.js'

export default createApp()
