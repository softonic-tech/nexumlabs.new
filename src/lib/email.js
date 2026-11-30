import { supabase, isSupabaseConfigured } from './supabase'
import { BUSINESS_EMAIL } from './brand'
import { fetchPaymentDetails } from './orders'
import { money } from './pricing'

const ACCENT = '#2b2fd9'
const PAPER = '#f3f4f8'
const MUTED = '#565b67'
const BG = '#0a0b12'
const PANEL = '#151826'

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

/**
 * Send via Supabase Edge Function `send-email` → Resend.
 * Browser cannot call Resend directly (CORS).
 */
export async function sendEmail({ to, subject, html, text }) {
  if (!isSupabaseConfigured || !supabase) {
    return { success: false, error: 'Supabase is not configured.' }
  }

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

function detailRow(label, value) {
  if (!value) return ''
  return `
    <tr>
      <td style="padding:8px 0;color:${MUTED};font-size:13px;width:42%;">${escapeHtml(label)}</td>
      <td style="padding:8px 0;color:${PAPER};font-size:14px;font-weight:600;text-align:right;">${escapeHtml(value)}</td>
    </tr>`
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
          <div style="font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:${ACCENT};font-weight:700;">Nexum Labs</div>
          <h1 style="margin:14px 0 8px;font-size:26px;line-height:1.15;color:${PAPER};">${escapeHtml(headline)}</h1>
        </td></tr>
        <tr><td style="padding:8px 24px 28px;">${bodyHtml}</td></tr>
        <tr><td style="padding:16px 24px 24px;border-top:1px solid #ffffff12;text-align:center;font-size:12px;color:${MUTED};line-height:1.5;">
          Research use only. Not for human consumption.<br>
          <a href="https://nexumlabs.eu" style="color:${ACCENT};text-decoration:none;">nexumlabs.eu</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function formatShipAddress(shipping) {
  if (!shipping) return '—'
  const lines = [
    shipping.line1,
    shipping.line2,
    [shipping.suburb, shipping.state, shipping.postcode].filter(Boolean).join(' '),
    shipping.country || 'Australia',
  ].filter(Boolean)
  return lines.join('\n')
}

/**
 * Contact form → support inbox + confirmation autoreply to the customer.
 */
export async function sendContactMessage({ name, email, message }) {
  const safeName = String(name || '').trim()
  const safeEmail = String(email || '').trim().toLowerCase()
  const safeMessage = String(message || '').trim()

  if (!safeName || !safeEmail || !safeMessage) {
    return { ok: false, error: 'Name, email, and message are required.' }
  }

  const staffSubject = `Contact form — ${safeName}`
  const staffBodyHtml = `
    <p style="margin:0 0 16px;font-size:15px;color:${PAPER};line-height:1.55;">
      New message from the storefront contact form.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;">
      ${detailRow('Name', safeName)}
      ${detailRow('Email', safeEmail)}
    </table>
    <p style="margin:0 0 8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};font-weight:700;">Message</p>
    <p style="margin:0;font-size:14px;color:${PAPER};line-height:1.6;white-space:pre-wrap;">${escapeHtml(safeMessage)}</p>
    <p style="margin:20px 0 0;font-size:12px;color:${MUTED};">Reply directly to ${escapeHtml(safeEmail)}.</p>
  `

  const staffHtml = wrapEmail({
    preheader: `Contact from ${safeName}`,
    headline: 'Contact form',
    bodyHtml: staffBodyHtml,
  })

  const staffResult = await sendEmail({
    to: BUSINESS_EMAIL,
    subject: staffSubject,
    html: staffHtml,
    text: [`Contact form from ${safeName} <${safeEmail}>`, '', safeMessage].join('\n'),
  })

  if (!staffResult.success) {
    return { ok: false, error: staffResult.error, id: staffResult.id }
  }

  const first = safeName.split(/\s+/)[0] || 'there'
  const autoBodyHtml = `
    <p style="margin:0 0 16px;font-size:15px;color:${PAPER};line-height:1.55;text-align:center;">
      Hi ${escapeHtml(first)}, we received your message and will get back to you shortly.
    </p>
    <p style="margin:0 0 8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};font-weight:700;text-align:center;">Your message</p>
    <p style="margin:0 0 20px;font-size:14px;color:${PAPER};line-height:1.6;white-space:pre-wrap;text-align:center;">${escapeHtml(safeMessage)}</p>
    <p style="margin:0;font-size:13px;color:${MUTED};line-height:1.55;text-align:center;">
      Need something faster? Email <a href="mailto:${escapeHtml(BUSINESS_EMAIL)}" style="color:${ACCENT};text-decoration:none;">${escapeHtml(BUSINESS_EMAIL)}</a>
      or reply to this confirmation.
    </p>
  `

  const autoHtml = wrapEmail({
    preheader: 'We received your message — Nexum Labs',
    headline: 'Message received',
    bodyHtml: autoBodyHtml,
  })

  const autoResult = await sendEmail({
    to: safeEmail,
    subject: 'We received your message — Nexum Labs',
    html: autoHtml,
    text: [
      `Hi ${first},`,
      '',
      'We received your message and will get back to you shortly.',
      '',
      'Your message:',
      safeMessage,
      '',
      `Contact: ${BUSINESS_EMAIL}`,
    ].join('\n'),
  })

  return {
    ok: true,
    id: staffResult.id,
    confirmationSent: Boolean(autoResult.success),
    confirmationError: autoResult.success ? undefined : autoResult.error,
  }
}

/**
 * Order confirmation + PayID / bank transfer instructions (PepLab-style).
 */
export async function sendOrderConfirmation({
  to,
  orderId,
  customerName,
  customerPhone,
  shipping,
  items,
  totals,
  payment: paymentOverride,
}) {
  const payment = paymentOverride || (await fetchPaymentDetails())
  const shipText = formatShipAddress(shipping)
  const shipHtml = escapeHtml(shipText).replace(/\n/g, '<br>')
  const totalLabel = money(totals.total)

  const itemRows = (items || [])
    .map((item) => {
      const name = escapeHtml(item.compound || item.name || 'Item')
      const size = escapeHtml(item.size || '')
      const qty = Number(item.qty) || 1
      const line = money((Number(item.price) || 0) * qty)
      return `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #ffffff10;color:${PAPER};font-size:14px;">
          <strong>${name}</strong>${size ? ` <span style="color:${MUTED};">· ${size}</span>` : ''}
          <div style="color:${MUTED};font-size:12px;margin-top:2px;">Qty ${qty}</div>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #ffffff10;color:${PAPER};font-size:14px;font-weight:600;text-align:right;vertical-align:top;">${line}</td>
      </tr>`
    })
    .join('')

  const bodyHtml = `
    <p style="margin:0 0 18px;text-align:center;font-size:15px;color:${PAPER};line-height:1.55;">
      Hi ${escapeHtml(customerName || 'there')}, we received your order and reserved your compounds.
      Transfer the <strong>exact</strong> amount below using the details in this email.
    </p>
    <div style="margin:0 0 20px;padding:16px;border-radius:12px;background:#0a0c0b;border:1px solid ${ACCENT}44;text-align:center;">
      <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};">Amount due</div>
      <div style="margin-top:8px;font-size:30px;font-weight:800;color:${ACCENT};">${escapeHtml(totalLabel)}</div>
      <div style="margin-top:6px;font-size:13px;color:${PAPER};">Order <strong style="font-family:ui-monospace,Menlo,Consolas,monospace;">${escapeHtml(orderId)}</strong></div>
    </div>
    ${itemRows ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;">${itemRows}</table>` : ''}
    <p style="margin:0 0 6px;text-align:center;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};font-weight:700;">Ship to</p>
    <p style="margin:0 0 20px;text-align:center;font-size:14px;color:${PAPER};line-height:1.55;">
      ${shipHtml}${customerPhone ? `<br><span style="color:${MUTED};">Phone: ${escapeHtml(customerPhone)}</span>` : ''}
    </p>
    <p style="margin:0 0 8px;text-align:center;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};font-weight:700;">Bank transfer</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 16px;">
      ${detailRow('PayID', payment.payId)}
      ${detailRow('Account name', payment.accountName)}
      ${detailRow('BSB', payment.bsb)}
      ${detailRow('Account number', payment.accountNumber)}
      ${detailRow('Bank', payment.bankName)}
    </table>
    <div style="margin:0 0 8px;padding:14px;border-radius:12px;background:#1a1408;border:1px solid ${ACCENT}55;text-align:center;">
      <div style="font-size:13px;color:${ACCENT};font-weight:700;">Payment reference (required)</div>
      <div style="margin-top:8px;font-size:20px;font-weight:800;font-family:ui-monospace,Menlo,Consolas,monospace;color:${PAPER};letter-spacing:.04em;">${escapeHtml(orderId)}</div>
      <div style="margin-top:8px;font-size:12px;color:${MUTED};">Use this exact code so we can match your payment.</div>
    </div>
    <p style="margin:18px 0 0;text-align:center;font-size:13px;color:${MUTED};line-height:1.55;">
      We dispatch from our EU logistics centre once payment clears.
    </p>
  `

  const html = wrapEmail({
    preheader: `Nexum Labs order ${orderId} — ${totalLabel} due`,
    headline: 'Order confirmed',
    bodyHtml,
  })

  const subject = `Your Nexum Labs order confirmation — ${orderId}`
  const result = await sendEmail({ to, subject, html })
  return { ok: result.success, error: result.error, id: result.id }
}
