/**
 * Vercel Function entry — all routes rewrite here (see vercel.json).
 * Export the Express app directly (Vercel Express runtime).
 */
import { createApp } from '../src/app.js'

export default createApp()
