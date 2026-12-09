/**
 * Pepnova-compatible Stripe PaymentIntent client.
 * Calls POST /api/payments/stripe/payment-intent on the Node backend.
 */

import { bogoFreeQtyForItem } from './black-month'

export async function createStripePaymentIntent(payload) {
  const res = await fetch('/api/payments/stripe/payment-intent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Could not start Stripe payment.')
  }
  if (!data.client_secret) {
    throw new Error('Stripe did not return a client secret.')
  }
  return data
}

/** Map this storefront's cart + checkout form into the Pepnova payload shape. */
export function buildStripePaymentIntentPayload({
  form,
  items,
  totals,
  userId = null,
  affiliateCode = null,
  currency = 'eur',
  servicePoint = null,
}) {
  const nameParts = String(form.name || '')
    .trim()
    .split(/\s+/)
  const first = nameParts[0] || 'Customer'
  const last = nameParts.slice(1).join(' ') || first

  const line1 = String(form.line1 || form.address || '').trim()
  const line2 = String(form.line2 || '').trim()
  const shippingAddress = [line1, line2].filter(Boolean).join(', ')
  const country = String(form.country || form.state || '').trim() || 'ES'

  return {
    customer_email: String(form.email || '').trim().toLowerCase(),
    customer_first_name: first,
    customer_last_name: last,
    customer_phone: String(form.phone || '').trim(),
    shipping_address: shippingAddress,
    shipping_line1: line1,
    shipping_line2: line2,
    shipping_suburb: String(form.suburb || form.city || '').trim() || '—',
    shipping_state: country,
    shipping_country: country,
    shipping_postcode: String(form.postcode || '').trim(),
    shipping_method: totals.shipMethod?.id || totals.shipMethod?.name || 'standard',
    shipping_method_label: totals.shipMethod?.name || totals.shipMethod?.id || 'Shipping',
    service_point_id: servicePoint?.id ? String(servicePoint.id) : null,
    service_point_name: servicePoint?.name || null,
    service_point_address: servicePoint?.formattedAddress || null,
    shipping_cost: Number(totals.shippingFee || 0),
    subtotal: Number(totals.subtotal || 0),
    discount_amount: Number(totals.discount || 0),
    points_redeemed: 0,
    total: Number(totals.total || 0),
    currency,
    age_verified: true,
    customer_notes: String(form.notes || '').trim(),
    affiliate_code: affiliateCode,
    user_id: userId,
    items: items.flatMap((item) => {
      const paid = {
        product_id: String(item.dbId || item.id || ''),
        name: item.compound || item.name,
        dosage: item.size || '',
        price: Number(item.price || 0),
        quantity: Number(item.qty || item.quantity || 1),
        is_free: false,
        is_preorder: false,
      }
      const freeQty = bogoFreeQtyForItem(item, item.qty || item.quantity)
      if (!freeQty) return [paid]
      return [
        paid,
        {
          ...paid,
          price: 0,
          quantity: freeQty,
          is_free: true,
          name: paid.name,
        },
      ]
    }),
    is_preorder: false,
  }
}
