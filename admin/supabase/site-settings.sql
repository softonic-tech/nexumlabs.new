-- Site settings (single row) — bank, promo, social, contact
-- Run in Supabase SQL Editor after schema.sql

create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  bank jsonb not null default '{}'::jsonb,
  promo jsonb not null default '{}'::jsonb,
  shipping jsonb not null default '{}'::jsonb,
  points jsonb not null default '{}'::jsonb,
  social jsonb not null default '{}'::jsonb,
  contact jsonb not null default '{}'::jsonb,
  site jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

alter table public.site_settings enable row level security;

drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings" on public.site_settings
  for select to anon, authenticated
  using (true);

drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into public.site_settings (
  id, bank, promo, shipping, points, social, contact, site
) values (
  1,
  '{
    "accountName": "",
    "payId": ""
  }'::jsonb,
  '{
    "code": "TIGER15",
    "percent": 15
  }'::jsonb,
  '{
    "freeThreshold": 150,
    "freeBacThreshold": 300,
    "rates": [
      {
        "id": "pickup",
        "name": "InPost pickup point",
        "eta": "3–5 days after dispatch",
        "price": 8.95,
        "deliveryType": "SERVICE_POINT",
        "enabled": true,
        "carrierPreset": "pickup"
      },
      {
        "id": "ups",
        "name": "UPS pickup point",
        "eta": "2–4 days after dispatch",
        "price": 19.99,
        "deliveryType": "SERVICE_POINT",
        "enabled": true,
        "carrierPreset": "ups"
      }
    ]
  }'::jsonb,
  '{
    "perDollar": 2
  }'::jsonb,
  '{
    "instagram": "",
    "facebook": "",
    "tiktok": "",
    "youtube": "",
    "x": ""
  }'::jsonb,
  '{
    "email": "support@tigerlabz.com",
    "phone": ""
  }'::jsonb,
  '{
    "tagline": "Premium research products. Manufacturer COA. Fast EU dispatch.",
    "supportNote": "EU research peptides — verified purity, discreet shipping.",
    "storefrontLive": true,
    "comingSoonHeadline": "COMING SOON",
    "comingSoonBody": "Tigerlabz is preparing the next drop. Leave your email and we will notify you when the catalogue goes live."
  }'::jsonb
)
on conflict (id) do nothing;

grant all on table public.site_settings to anon, authenticated, service_role;
