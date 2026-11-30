import { supabase, isSupabaseConfigured } from './supabase'

/** Orders + line items for the signed-in customer (RLS filters by user_id). */
export async function fetchMyOrders() {
  if (!isSupabaseConfigured || !supabase) return []

  const { data: orders, error } = await supabase
    .from('orders')
    .select(
      'id,status,customer_name,customer_email,subtotal,shipping_fee,discount,total,points_earned,shipping,created_at,order_items(id,name,variant_label,qty,price,img)',
    )
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Orders fetch failed:', error.message)
    throw new Error(error.message)
  }

  return orders || []
}
