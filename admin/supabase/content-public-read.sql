-- Public read for storefront FAQs + product copy (publishable key)
-- Data is seeded elsewhere; run once if guest browsers get empty FAQs.

alter table public.faq_entry enable row level security;
alter table public.product enable row level security;
alter table public.product_translation enable row level security;

drop policy if exists faq_entry_public_read on public.faq_entry;
create policy faq_entry_public_read on public.faq_entry
  for select
  to anon, authenticated
  using (true);

drop policy if exists product_public_read_slug on public.product;
create policy product_public_read_slug on public.product
  for select
  to anon, authenticated
  using (true);

drop policy if exists product_translation_public_read on public.product_translation;
create policy product_translation_public_read on public.product_translation
  for select
  to anon, authenticated
  using (true);