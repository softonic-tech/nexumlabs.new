-- Optional: allow Supabase service_role to allocate Nest order/invoice numbers
-- during Vite→Nest order sync. Run once in Supabase SQL Editor if RPC calls fail.
-- Sync still works without these (falls back to the storefront order id).

grant execute on function public.next_order_number() to service_role;
grant execute on function public.allocate_invoice_number() to service_role;
