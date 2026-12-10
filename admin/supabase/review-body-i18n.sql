-- Localized review text per storefront locale (one row per reviewer + product).

alter table public.reviews
  add column if not exists body_i18n jsonb not null default '{}'::jsonb;

comment on column public.reviews.body_i18n is
  'Locale keys en, es, fr, nl — storefront picks by language; body kept as legacy fallback';

update public.reviews
set body_i18n = jsonb_build_object('fr', body)
where body <> ''
  and (body_i18n is null or body_i18n = '{}'::jsonb);