-- Repair live site_settings so admin Settings save works.
-- Older tables often only have a subset of columns; CREATE TABLE IF NOT EXISTS
-- never adds the missing ones. Safe to re-run.

alter table public.site_settings add column if not exists bank jsonb not null default '{}'::jsonb;
alter table public.site_settings add column if not exists promo jsonb not null default '{}'::jsonb;
alter table public.site_settings add column if not exists shipping jsonb not null default '{}'::jsonb;
alter table public.site_settings add column if not exists points jsonb not null default '{}'::jsonb;
alter table public.site_settings add column if not exists social jsonb not null default '{}'::jsonb;
alter table public.site_settings add column if not exists contact jsonb not null default '{}'::jsonb;
alter table public.site_settings add column if not exists site jsonb not null default '{}'::jsonb;
alter table public.site_settings add column if not exists updated_at timestamptz not null default now();

-- Some databases were created with camelCase "updatedAt" (NOT NULL, no default) — fixes admin upsert errors.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'site_settings'
      and column_name = 'updatedAt'
  ) then
    execute 'alter table public.site_settings alter column "updatedAt" set default now()';
    execute 'update public.site_settings set "updatedAt" = coalesce("updatedAt", now())';
    execute 'alter table public.site_settings alter column "updatedAt" set not null';
  end if;
end $$;

-- Seed empty JSON defaults where null somehow slipped in
update public.site_settings
set
  bank = coalesce(bank, '{}'::jsonb),
  promo = coalesce(promo, '{}'::jsonb),
  shipping = coalesce(shipping, '{}'::jsonb),
  points = coalesce(points, '{}'::jsonb),
  social = coalesce(social, '{}'::jsonb),
  contact = coalesce(contact, '{}'::jsonb),
  site = coalesce(site, '{}'::jsonb);

-- Default shipping rates if missing / empty
update public.site_settings
set shipping = coalesce(shipping, '{}'::jsonb) || jsonb_build_object(
  'rates',
  '[
    {
      "id": "pickup",
      "name": "InPost pickup point",
      "eta": "3-5 days after dispatch",
      "price": 8.95,
      "deliveryType": "SERVICE_POINT",
      "enabled": true,
      "carrierPreset": "pickup"
    },
    {
      "id": "ups",
      "name": "UPS pickup point",
      "eta": "2-4 days after dispatch",
      "price": 19.99,
      "deliveryType": "SERVICE_POINT",
      "enabled": true,
      "carrierPreset": "ups"
    }
  ]'::jsonb
)
where case
  when jsonb_typeof(shipping -> 'rates') = 'array'
    then jsonb_array_length(shipping -> 'rates') = 0
  else true
end;

-- Reload PostgREST schema cache so new columns are visible immediately
notify pgrst, 'reload schema';
