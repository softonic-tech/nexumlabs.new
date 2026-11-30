import { supabase, fmtMoney } from './supabase'

const GOLD = '#2b2fd9'
const PAPER = '#f0efe8'
const MUTED = '#9a9e98'
const BG = '#0b0d0c'
const PANEL = '#141816'
const OK = '#86efac'
const WARN = '#fbbf24'

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

async function edgeInvokeErrorMessage(error) {
  const fallback = error?.message || 'Edge function failed'
  try {
    const ctx = error?.context
    if (ctx && typeof ctx.json === 'function') {
      const body = await ctx.clone().json()
      if (body?.error != null) return String(body.error)
      if (body?.message != null) return String(body.message)
    }
  } catch {
    /* keep fallback */
  }
  return fallback
}

export async function sendEmail({ to, subject, html, text }) {
  const { data: res, error } = await supabase.functions.invoke('send-email', {
    body: { to, subject, html, ...(text ? { text } : {}) },
  })

  if (error) {
    return { success: false, error: await edgeInvokeErrorMessage(error) }
  }
  if (res && typeof res === 'object' && res.error) {
    return { success: false, error: String(res.error) }
  }

  const id =
    res && typeof res === 'object' && res.id != null ? String(res.id) : ''
  if (!id) {
    return {
      success: false,
      error:
        'Resend did not return a message id. Deploy send-email and set RESEND secrets.',
    }
  }
  return { success: true, id }
}

function wrapEmail({ preheader, headline, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(headline)}</title></head>
<body style="margin:0;padding:0;background:${BG};font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${BG};padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:${PANEL};border:1px solid #ffffff14;border-radius:16px;overflow:hidden;">
        <tr><td style="padding:28px 24px 8px;text-align:center;">
          <div style="font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:${GOLD};font-weight:700;">Nexum Labs</div>
          <h1 style="margin:14px 0 8px;font-size:26px;line-height:1.15;color:${PAPER};">${escapeHtml(headline)}</h1>
        </td></tr>
        <tr><td style="padding:8px 24px 28px;">${bodyHtml}</td></tr>
        <tr><td style="padding:16px 24px 24px;border-top:1px solid #ffffff12;text-align:center;font-size:12px;color:${MUTED};line-height:1.5;">
          Research use only. Not for human consumption.<br>
          <a href="https://nexumlabs.eu" style="color:${GOLD};text-decoration:none;">nexumlabs.eu</a>
          · <a href="mailto:hello@nexumlabs.eu" style="color:${GOLD};text-decoration:none;">hello@nexumlabs.eu</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function callout(inner, tone = 'info') {
  const border =
    tone === 'success' ? `${OK}55` : tone === 'warn' ? `${WARN}55` : `${GOLD}44`
  const bg =
    tone === 'success' ? '#0f1a12' : tone === 'warn' ? '#1a1408' : '#0a0c0b'
  return `<div style="margin:0 0 18px;padding:16px;border-radius:12px;background:${bg};border:1px solid ${border};text-align:center;">${inner}</div>`
}

function cta(href, label) {
  return `<p style="margin:18px 0 0;text-align:center;">
    <a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:linear-gradient(120deg,#f0d19a,#d4a85a 55%,#b8873d);color:#120e08;font-weight:700;font-size:13px;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;">${escapeHtml(label)}</a>
  </p>`
}

export async function sendPaymentReceived({ to, orderId, total }) {
  const on = escapeHtml(orderId)
  const tot = escapeHtml(fmtMoney(total))
  const html = wrapEmail({
    preheader: `We received your payment for order ${orderId}`,
    headline: 'Payment received',
    bodyHtml: `
      ${callout(
        `<span style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};">Payment received</span><br>
         <span style="font-size:15px;color:${PAPER};">Order <strong style="font-family:ui-monospace,Menlo,Consolas,monospace;">${on}</strong></span><br>
         <span style="font-size:28px;font-weight:800;color:${OK};margin-top:6px;display:inline-block;">${tot}</span>`,
        'success',
      )}
      <p style="margin:0;text-align:center;font-size:15px;color:${MUTED};line-height:1.6;">
        Your order is now <strong style="color:${PAPER};">being prepared</strong>. We aim to pack and dispatch from Sydney within <strong style="color:${PAPER};">24 hours</strong> of cleared funds.
      </p>
      <p style="margin:16px 0 0;text-align:center;font-size:14px;color:${MUTED};">
        You’ll get a separate email when your order has shipped.
      </p>
    `,
  })
  return sendEmail({
    to,
    subject: `Payment received — Nexum Labs order ${orderId}`,
    html,
  })
}

export async function sendOrderProcessing({ to, orderId }) {
  const on = escapeHtml(orderId)
  const html = wrapEmail({
    preheader: `Your Nexum Labs order ${orderId} is being prepared`,
    headline: 'Order processing',
    bodyHtml: `
      ${callout(
        `<span style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};">Status</span><br>
         <span style="font-size:22px;font-weight:800;color:${PAPER};">Processing</span><br>
         <span style="font-size:14px;color:${MUTED};margin-top:6px;display:inline-block;">Order <strong style="font-family:ui-monospace,Menlo,Consolas,monospace;color:${PAPER};">${on}</strong> is being packed.</span>`,
      )}
      <p style="margin:0;text-align:center;font-size:15px;color:${MUTED};line-height:1.6;">
        We’ll email you again once your parcel has left our facility.
      </p>
    `,
  })
  return sendEmail({
    to,
    subject: `Processing — Nexum Labs order ${orderId}`,
    html,
  })
}

export async function sendOrderShipped({ to, orderId }) {
  const on = escapeHtml(orderId)

  const html = wrapEmail({
    preheader: `Your Nexum Labs order ${orderId} has shipped`,
    headline: 'Shipped',
    bodyHtml: `
      ${callout(
        `<span style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};">Status</span><br>
         <span style="font-size:22px;font-weight:800;color:${PAPER};">Shipped</span><br>
         <span style="font-size:14px;color:${MUTED};margin-top:6px;display:inline-block;">Order <strong style="font-family:ui-monospace,Menlo,Consolas,monospace;color:${PAPER};">${on}</strong> has left our Sydney facility.</span>`,
      )}
      <p style="margin:0;text-align:center;font-size:15px;color:${MUTED};line-height:1.6;">
        Your parcel is on the way. Typical delivery is <strong style="color:${PAPER};">1–3 business days</strong> (Express) or <strong style="color:${PAPER};">3–7</strong> (Standard).
      </p>
      <p style="margin:16px 0 0;text-align:center;font-size:14px;color:${MUTED};">
        Questions? Email <a href="mailto:hello@nexumlabs.eu" style="color:${GOLD};">hello@nexumlabs.eu</a>.
      </p>
    `,
  })
  return sendEmail({
    to,
    subject: `Shipped — Nexum Labs order ${orderId}`,
    html,
  })
}

export async function sendOrderDelivered({ to, orderId, customerName }) {
  const first = (customerName || '').trim().split(/\s+/)[0]
  const greeting = first ? `Hi ${escapeHtml(first)}` : 'Hi'
  const on = escapeHtml(orderId)
  const html = wrapEmail({
    preheader: `Your Nexum Labs order ${orderId} was delivered`,
    headline: 'Delivered',
    bodyHtml: `
      <p style="margin:0 0 16px;text-align:left;font-size:15px;color:${PAPER};line-height:1.65;">${greeting},</p>
      <p style="margin:0 0 16px;text-align:left;font-size:15px;color:${MUTED};line-height:1.65;">
        Your order <strong style="color:${PAPER};font-family:ui-monospace,Menlo,Consolas,monospace;">${on}</strong> has been marked as delivered.
      </p>
      <p style="margin:0 0 16px;text-align:left;font-size:15px;color:${MUTED};line-height:1.65;">
        If anything isn’t right with the shipment, reply to this email or contact
        <a href="mailto:hello@nexumlabs.eu" style="color:${GOLD};">hello@nexumlabs.eu</a> and we’ll sort it out.
      </p>
      <p style="margin:0;text-align:left;font-size:15px;color:${MUTED};line-height:1.65;">
        Thank you for ordering with Nexum Labs.
      </p>
      ${cta('https://nexumlabs.eu/shop', 'Browse the catalogue')}
    `,
  })
  return sendEmail({
    to,
    subject: `Delivered — Nexum Labs order ${orderId}`,
    html,
  })
}

export async function sendOrderCancelled({ to, orderId }) {
  const on = escapeHtml(orderId)
  const html = wrapEmail({
    preheader: `Nexum Labs order ${orderId} was cancelled`,
    headline: 'Order cancelled',
    bodyHtml: `
      ${callout(
        `<span style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};">Status</span><br>
         <span style="font-size:22px;font-weight:800;color:${PAPER};">Cancelled</span><br>
         <span style="font-size:14px;color:${MUTED};margin-top:6px;display:inline-block;">Order <strong style="font-family:ui-monospace,Menlo,Consolas,monospace;color:${PAPER};">${on}</strong></span>`,
        'warn',
      )}
      <p style="margin:0;text-align:center;font-size:15px;color:${MUTED};line-height:1.6;">
        This order has been cancelled. If that’s unexpected, reply to this email or write to
        <a href="mailto:hello@nexumlabs.eu" style="color:${GOLD};">hello@nexumlabs.eu</a>.
      </p>
    `,
  })
  return sendEmail({
    to,
    subject: `Cancelled — Nexum Labs order ${orderId}`,
    html,
  })
}

/**
 * Map Nexum Labs admin statuses → customer emails (PepLab-style, no carrier integration).
 * Skips "Awaiting payment" (already covered by checkout confirmation).
 */
export async function sendOrderStatusEmail(order, status) {
  const to = (order?.customer_email || '').trim()
  if (!to) return { success: false, error: 'Order has no customer email', skipped: true }

  const orderId = order.id
  switch (status) {
    case 'Payment received':
      return sendPaymentReceived({ to, orderId, total: order.total })
    case 'Processing':
      return sendOrderProcessing({ to, orderId })
    case 'Shipped':
      return sendOrderShipped({ to, orderId })
    case 'Delivered':
      return sendOrderDelivered({
        to,
        orderId,
        customerName: order.customer_name,
      })
    case 'Cancelled':
      return sendOrderCancelled({ to, orderId })
    default:
      return { success: true, skipped: true }
  }
}
