import { useEffect } from 'react'
import { initDataLayer } from '../lib/data-layer'

/**
 * Boots dataLayer and optionally Google Tag Manager (VITE_GTM_ID).
 */
export default function Analytics() {
  useEffect(() => {
    initDataLayer()

    const gtmId = String(import.meta.env.VITE_GTM_ID || '').trim()
    if (!gtmId || typeof document === 'undefined') return undefined

    const existing = document.querySelector(`script[data-gtm="${gtmId}"]`)
    if (existing) return undefined

    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' })

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`
    script.setAttribute('data-gtm', gtmId)
    document.head.appendChild(script)

    const noscript = document.createElement('noscript')
    const iframe = document.createElement('iframe')
    iframe.src = `https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`
    iframe.height = '0'
    iframe.width = '0'
    iframe.style.display = 'none'
    iframe.style.visibility = 'hidden'
    noscript.appendChild(iframe)
    document.body.insertBefore(noscript, document.body.firstChild)

    return undefined
  }, [])

  return null
}