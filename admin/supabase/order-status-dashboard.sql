-- Client-dashboard statuses that are not already on public.order_status.
-- Existing rows keep Awaiting payment / Payment received / Processing / Shipped /
-- Delivered / Cancelled. Run each statement on its own if the editor wraps them
-- in a transaction (Postgres cannot add an enum value inside a transaction on
-- older versions).

alter type public.order_status add value if not exists 'PENDING';
alter type public.order_status add value if not exists 'PAYMENT_MISMATCH';
alter type public.order_status add value if not exists 'REFUNDED';
alter type public.order_status add value if not exists 'PARTIALLY_REFUNDED';
alter type public.order_status add value if not exists 'FAILED';
