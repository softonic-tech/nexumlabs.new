import { round2, unitPriceWithVolume } from './pricing'

export function stripeLineItems(items, totals) {
  const lines = items.map((item) => {
    const unit =
      totals.appliedSource === 'promo'
        ? round2(item.price * (1 - totals.discountPercent / 100))
        : unitPriceWithVolume(item.price, item.qty)
    return {
      name: [item.compound, item.size].filter(Boolean).join(' · '),
      quantity: item.qty,
      unitAmountCents: Math.round(unit * 100),
    }
  })

  if (totals.shippingFee > 0) {
    lines.push({
      name: totals.shipMethod?.name || 'Shipping',
      quantity: 1,
      unitAmountCents: Math.round(totals.shippingFee * 100),
    })
  }

  return lines.filter((line) => line.unitAmountCents >= 1 && line.quantity > 0)
}

export async function startStripeCheckout({ orderId, email, lines }) {
  const res = await fetch('/api/stripe-checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, email, lines }),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok || !payload.url) {
    throw new Error(payload.error || 'Could not open Stripe.')
  }
  return payload.url
}

export async function readStripeSession(sessionId) {
  const res = await fetch(`/api/stripe-checkout?session_id=${encodeURIComponent(sessionId)}`)
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(payload.error || 'Could not confirm payment.')
  return payload
}
