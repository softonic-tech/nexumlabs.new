const SUPPORT_EMAIL = 'contact@nexum-labs.eu'
const DEFAULT_FROM = 'Nexum Labs <contact@nexum-labs.eu>'

function normalizeResendFrom(value) {
  const raw = String(value || '').trim()
  if (!raw) return DEFAULT_FROM
  const angled = raw.match(/^(.*)<\s*([^<>@\s]+@[^<>@\s]+)\s*>$/)
  if (angled) {
    const name = angled[1].trim().replace(/^["']|["']$/g, '') || 'Nexum Labs'
    return `${name} <${angled[2].trim().toLowerCase()}>`
  }
  if (/^[^<>@\s]+@[^<>@\s]+$/.test(raw)) {
    return `Nexum Labs <${raw.toLowerCase()}>`
  }
  const loose = raw.match(/([^<>@\s]+@[^<>@\s]+)/)
  if (loose) return `Nexum Labs <${loose[1].toLowerCase()}>`
  return DEFAULT_FROM
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })

function money(value) {
  return euro.format(Number(value) || 0)
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function parseBody(req) {
  if (req.body == null || req.body === '') return {}
  if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body)
  return raw ? JSON.parse(raw) : {}
}

function json(res, status, payload) {
  Object.entries(CORS).forEach(([key, value]) => res.setHeader(key, value))
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

async function supabaseGet(env, path) {
  const base = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!base || !key) {
    throw new Error('Supabase is not configured for order email.')
  }
  const response = await fetch(`${base}/rest/v1/${path}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
  })
  if (!response.ok) {
    throw new Error(`Could not load ${path.split('?')[0]} (${response.status}).`)
  }
  return response.json()
}

function copyForStatus(status, order, bank) {
  const id = order.id
  const first = (order.customer_name || 'there').trim().split(/\s+/)[0]
  const payId = bank?.payId || SUPPORT_EMAIL
  const accountName = bank?.accountName || 'Nexum Labs'

  const templates = {
    'Awaiting payment': {
      subject: `Order confirmed — ${id}`,
      heading: 'Order received',
      intro: `Thanks ${first}. Your protocol is held as <strong>Awaiting payment</strong>. Transfer the total using your order reference so we can match it.`,
      extra: `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#14110c;border:1px solid #3a311f;border-radius:12px">
          <tr><td style="padding:16px 18px;font:13px/1.6 'DM Sans',Arial,sans-serif;color:#f0d7a4">
            <strong style="display:block;margin-bottom:8px;letter-spacing:.08em;text-transform:uppercase;font-size:11px;color:#2b2fd9">Pay by PayID</strong>
            PayID: <strong>${escapeHtml(payId)}</strong><br>
            Account name: <strong>${escapeHtml(accountName)}</strong><br>
            Reference: <strong>${escapeHtml(id)}</strong><br>
            Amount: <strong>${money(order.total)}</strong>
          </td></tr>
        </table>
        <p style="margin:0 0 18px;color:#b9b6ad;font:14px/1.6 'DM Sans',Arial,sans-serif">We confirm transfers within one business day, then pack from EU logistics centre.</p>
      `,
    },
    'Payment received': {
      subject: `Payment received — ${id}`,
      heading: 'Payment received',
      intro: `Thanks ${first}. Payment for <strong>${escapeHtml(id)}</strong> is confirmed. We are moving your order into processing.`,
    },
    Processing: {
      subject: `Your order is being packed — ${id}`,
      heading: 'Packing your order',
      intro: `Good news ${first}. <strong>${escapeHtml(id)}</strong> is being packed in discreet cold-chain packaging at our EU logistics centre facility.`,
    },
    Shipped: {
      subject: `Your order has shipped — ${id}`,
      heading: 'Order shipped',
      intro: `${first}, <strong>${escapeHtml(id)}</strong> has left our EU logistics centre facility. Tracking details follow as soon as carrier assigns them.`,
    },
    Delivered: {
      subject: `Your order was delivered — ${id}`,
      heading: 'Delivered',
      intro: `${first}, <strong>${escapeHtml(id)}</strong> is marked delivered. If anything looks off, reply to this email within 7 days.`,
    },
    Cancelled: {
      subject: `Order cancelled — ${id}`,
      heading: 'Order cancelled',
      intro: `${first}, <strong>${escapeHtml(id)}</strong> has been cancelled. If this is unexpected, reply to this email and we will help.`,
    },
  }

  return templates[status] || {
    subject: `Order update — ${id}`,
    heading: 'Order update',
    intro: `${first}, the status of <strong>${escapeHtml(id)}</strong> is now <strong>${escapeHtml(status)}</strong>.`,
  }
}

function renderEmail({ status, order, items, bank }) {
  const copy = copyForStatus(status, order, bank)
  const ship = order.shipping || {}
  const address = [
    order.customer_name,
    ship.line1,
    ship.line2,
    [ship.suburb, ship.state, ship.postcode].filter(Boolean).join(' '),
    ship.country,
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join('<br>')

  const rows = (items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #2a2a2a;color:#f2f2f0">${escapeHtml(item.name)}<br><span style="color:#8f948e;font-size:12px">${escapeHtml(item.variant_label || '')} · ×${item.qty}</span></td>
        <td style="padding:10px 0;border-bottom:1px solid #2a2a2a;text-align:right;color:#f2f2f0">${money(Number(item.price) * Number(item.qty))}</td>
      </tr>`,
    )
    .join('')

  const html = `<!doctype html>
<html><body style="margin:0;background:#070909;padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0c0c0c;border:1px solid #2a2a2a;border-radius:16px;overflow:hidden">
        <tr><td style="padding:22px 24px;border-bottom:1px solid #2a2a2a">
          <p style="margin:0 0 6px;font:11px/1 'DM Sans',Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#2b2fd9">Nexum Labs</p>
          <h1 style="margin:0;font:600 26px/1.15 'DM Sans',Arial,sans-serif;color:#f0efe8">${escapeHtml(copy.heading)}</h1>
        </td></tr>
        <tr><td style="padding:22px 24px">
          <p style="margin:0 0 18px;font:15px/1.6 'DM Sans',Arial,sans-serif;color:#d8d4c8">${copy.intro}</p>
          ${copy.extra || ''}
          <p style="margin:0 0 10px;font:11px/1 'DM Sans',Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#2b2fd9">Order ${escapeHtml(order.id)}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px">${rows}</table>
          <p style="margin:0 0 6px;color:#b9b6ad;font:14px/1.6 'DM Sans',Arial,sans-serif">Subtotal ${money(order.subtotal)}</p>
          ${Number(order.discount) > 0 ? `<p style="margin:0 0 6px;color:#e8c57a;font:14px/1.6 'DM Sans',Arial,sans-serif">Discount −${money(order.discount)}</p>` : ''}
          <p style="margin:0 0 6px;color:#b9b6ad;font:14px/1.6 'DM Sans',Arial,sans-serif">Shipping ${Number(order.shipping_fee) === 0 ? 'Free' : money(order.shipping_fee)}</p>
          <p style="margin:0 0 22px;color:#f0efe8;font:600 16px/1.5 'DM Sans',Arial,sans-serif">Total ${money(order.total)}</p>
          ${address ? `<p style="margin:0 0 8px;font:11px/1 'DM Sans',Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#2b2fd9">Ship to</p><p style="margin:0 0 22px;color:#d8d4c8;font:14px/1.6 'DM Sans',Arial,sans-serif">${address}</p>` : ''}
          <p style="margin:0;color:#8f948e;font:13px/1.6 'DM Sans',Arial,sans-serif">Questions? Reply to this email or write to <a href="mailto:${SUPPORT_EMAIL}" style="color:#e8c57a">${SUPPORT_EMAIL}</a>. Research use only. Not for human consumption.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`

  return { subject: `${copy.subject} · Nexum Labs`, html }
}

export async function handleOrderEmail(req, res, env = process.env) {
  if (req.method === 'OPTIONS') {
    Object.entries(CORS).forEach(([key, value]) => res.setHeader(key, value))
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method !== 'POST') {
    json(res, 405, { ok: false, error: 'POST only' })
    return
  }

  try {
    const body = parseBody(req)
    const orderId = String(body.orderId || '').trim()
    const status = String(body.status || '').trim()
    if (!orderId || !status) {
      json(res, 400, { ok: false, error: 'orderId and status are required' })
      return
    }

    const apiKey = env.RESEND_API_KEY
    if (!apiKey) {
      json(res, 503, { ok: false, error: 'RESEND_API_KEY is not configured' })
      return
    }

    const [orders, items, settings] = await Promise.all([
      supabaseGet(env, `orders?id=eq.${encodeURIComponent(orderId)}&select=*`),
      supabaseGet(env, `order_items?order_id=eq.${encodeURIComponent(orderId)}&select=*`),
      supabaseGet(env, 'site_settings?id=eq.1&select=bank,contact'),
    ])

    const order = orders?.[0]
    if (!order) {
      json(res, 404, { ok: false, error: 'Order not found' })
      return
    }

    const customer = String(order.customer_email || '').trim().toLowerCase()
    if (!customer) {
      json(res, 422, { ok: false, error: 'Order has no customer email' })
      return
    }

    const bank = settings?.[0]?.bank || {}
    const notify = (env.ORDER_NOTIFY_EMAIL || settings?.[0]?.contact?.email || SUPPORT_EMAIL)
      .trim()
      .toLowerCase()
    const { subject, html } = renderEmail({ status, order, items, bank })

    const payload = {
      from: normalizeResendFrom(env.RESEND_FROM || env.RESEND_FROM_EMAIL || DEFAULT_FROM),
      to: [customer],
      reply_to: SUPPORT_EMAIL,
      subject,
      html,
    }
    if (notify && notify !== customer) payload.bcc = [notify]

    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    const result = await sent.json().catch(() => ({}))
    if (!sent.ok) {
      json(res, sent.status, { ok: false, error: result.message || 'Resend rejected the email' })
      return
    }

    json(res, 200, { ok: true, id: result.id || null })
  } catch (error) {
    json(res, 500, { ok: false, error: error.message || 'Could not send order email' })
  }
}

export default async function handler(req, res) {
  await handleOrderEmail(req, res, process.env)
}
