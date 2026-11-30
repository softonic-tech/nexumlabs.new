import { BUSINESS_EMAIL } from './brand'
import { supabase, isSupabaseConfigured } from './supabase'
import { generateOrderId } from './pricing'

/** Shown when `site_settings` has not been filled in yet. */
export const FALLBACK_PAYMENT = {
  accountName: 'Nexum Labs',
  payId: BUSINESS_EMAIL,
  bsb: '',
  accountNumber: '',
  bankName: '',
}

export async function notifyOrderEmail(orderId, status) {
  try {
    const res = await fetch('/api/order-email', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ orderId, status }),
    })
    const payload = await res.json().catch(() => ({}))
    if (!res.ok || payload.ok === false) {
      return { ok: false, error: payload.error || `HTTP ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err?.message || 'Email send failed' }
  }
}

export async function fetchPaymentDetails() {
  if (!isSupabaseConfigured) return FALLBACK_PAYMENT
  const { data, error } = await supabase
    .from('site_settings')
    .select('bank')
    .eq('id', 1)
    .maybeSingle()

  if (error || !data?.bank) return FALLBACK_PAYMENT
  return { ...FALLBACK_PAYMENT, ...data.bank }
}

/**
 * Writes the order and its line items. Anonymous inserts are permitted by the
 * RLS policies in admin/supabase/schema.sql, so no sign-in is required.
 */
export async function placeOrder({ customer, shipping, items, totals, notes, userId, paymentMethod = 'stripe' }) {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Online ordering is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env and restart the dev server.',
    )
  }

  const orderId = generateOrderId()

  const { error: orderError } = await supabase.from('orders').insert({
    id: orderId,
    status: 'Awaiting payment',
    payment_method: paymentMethod,
    customer_email: customer.email,
    customer_name: customer.name,
    customer_phone: customer.phone,
    shipping,
    subtotal: totals.subtotal,
    shipping_fee: totals.shippingFee,
    discount: totals.discount,
    total: totals.total,
    points_earned: totals.pointsEarned,
    notes: notes || '',
    ...(userId ? { user_id: userId } : {}),
  })

  if (orderError) throw new Error(orderError.message)

  const { error: itemsError } = await supabase.from('order_items').insert(
    items.map((item) => ({
      order_id: orderId,
      product_id: item.dbId || item.id,
      name: item.compound,
      variant_label: item.size,
      qty: item.qty,
      price: item.price,
      img: item.image,
    })),
  )

  if (itemsError) throw new Error(itemsError.message)

  return orderId
}
