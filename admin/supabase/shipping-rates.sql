-- Adds shipping tariffs to site_settings.
-- Your live table was created before the shipping column existed.
-- CREATE TABLE IF NOT EXISTS does not add columns to a table that is already there.

alter table public.site_settings
  add column if not exists shipping jsonb not null default '{}'::jsonb;

-- The existing before-update trigger writes NEW.updated_at.
alter table public.site_settings
  add column if not exists updated_at timestamptz not null default now();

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
