-- Run once in Supabase SQL Editor (safe to re-run).
-- Fixes: permission denied on products/orders + missing profiles/reviews/site_settings.

-- ---------------------------------------------------------------------------
-- Privileges on tables from schema.sql
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on table public.admin_users to authenticated;
grant all on table public.products to anon, authenticated, service_role;
grant all on table public.product_variants to anon, authenticated, service_role;
grant all on table public.orders to anon, authenticated, service_role;
grant all on table public.order_items to anon, authenticated, service_role;

grant execute on function public.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Profiles + reviews (storefront.sql)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  shipping jsonb not null default '{}'::jsonb,
  points int not null default 0 check (points >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_name text not null default '',
  rating int not null check (rating between 1 and 5),
  body text not null default '',
  order_id text references public.orders (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create index if not exists reviews_product_id_idx on public.reviews (product_id);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = new.id;

  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'user'), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Public read reviews" on public.reviews;
create policy "Public read reviews" on public.reviews
  for select to anon, authenticated
  using (true);

drop policy if exists "Users insert own reviews" on public.reviews;
create policy "Users insert own reviews" on public.reviews
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users delete own reviews" on public.reviews;
create policy "Users delete own reviews" on public.reviews
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Admins manage reviews" on public.reviews;
create policy "Admins manage reviews" on public.reviews
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant all on table public.profiles to authenticated, service_role;
grant all on table public.reviews to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Site settings (site-settings.sql)
-- ---------------------------------------------------------------------------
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
    "freeBacThreshold": 300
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
    "tagline": "Premium research products. Manufacturer COA. Fast Australian dispatch.",
    "supportNote": "AU research peptides — verified purity, discreet shipping.",
    "storefrontLive": true,
    "comingSoonHeadline": "COMING SOON",
    "comingSoonBody": "Tigerlabz is preparing the next drop. Leave your email and we will notify you when the catalogue goes live."
  }'::jsonb
)
on conflict (id) do nothing;

grant all on table public.site_settings to anon, authenticated, service_role;
