-- Janoshik verification fields mirrored from Nexum certificates API
-- Run after product-coa.sql

alter table public.products
  add column if not exists coa_verification_key text,
  add column if not exists coa_verification_url text,
  add column if not exists coa_laboratory text;

comment on column public.products.coa_verification_key is
  'Lab verification key (e.g. Janoshik), from published COA register.';
comment on column public.products.coa_verification_url is
  'Public lab verify URL for this COA batch.';
comment on column public.products.coa_laboratory is
  'Testing laboratory name for the published COA.';