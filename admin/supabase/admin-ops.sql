-- Admin ops: categories, pack components, shipments, refund tracking
-- Run in Supabase SQL Editor after schema.sql

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists categories_sort_order_idx
  on public.categories (sort_order);

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

insert into public.categories (slug, name, sort_order)
select * from (values
  ('metabolic', 'Metabolic', 10),
  ('recovery', 'Recovery', 20),
  ('growth', 'Growth', 30),
  ('repair', 'Repair', 40),
  ('bundles', 'Bundles', 50),
  ('essentials', 'Essentials', 60),
  ('glp', 'GLP', 70)
) as v(slug, name, sort_order)
where not exists (select 1 from public.categories limit 1);

-- ---------------------------------------------------------------------------
-- Pack components (child SKUs inside a pack product)
-- ---------------------------------------------------------------------------
create table if not exists public.pack_components (
  id uuid primary key default gen_random_uuid(),
  pack_product_id text not null references public.products (id) on delete cascade,
  component_product_id text not null references public.products (id) on delete restrict,
  qty int not null default 1 check (qty > 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (pack_product_id, component_product_id)
);

create index if not exists pack_components_pack_idx
  on public.pack_components (pack_product_id);

-- ---------------------------------------------------------------------------
-- Order payment / refund columns
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists stripe_payment_intent_id text,
  add column if not exists refunded_total numeric(10, 2) not null default 0,
  add column if not exists refund_reason text not null default '';

create index if not exists orders_stripe_pi_idx
  on public.orders (stripe_payment_intent_id)
  where stripe_payment_intent_id is not null;

update public.orders
set stripe_payment_intent_id = substring(admin_notes from 'stripe_payment_intent_id=(pi_[A-Za-z0-9_]+)')
where stripe_payment_intent_id is null
  and admin_notes ~ 'stripe_payment_intent_id=pi_';

-- ---------------------------------------------------------------------------
-- Shipments (Sendcloud labels)
-- ---------------------------------------------------------------------------
create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'labelled', 'failed', 'cancelled', 'in_transit', 'delivered')),
  provider text not null default 'sendcloud',
  sendcloud_shipment_id text,
  sendcloud_parcel_id text,
  tracking_number text,
  tracking_url text,
  label_url text,
  shipping_option_code text,
  weight_grams int not null default 250,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shipments_order_id_idx on public.shipments (order_id);
create unique index if not exists shipments_active_order_uidx
  on public.shipments (order_id)
  where status in ('pending', 'labelled', 'in_transit');

drop trigger if exists shipments_set_updated_at on public.shipments;
create trigger shipments_set_updated_at
  before update on public.shipments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.categories enable row level security;
alter table public.pack_components enable row level security;
alter table public.shipments enable row level security;

drop policy if exists "public read active categories" on public.categories;
create policy "public read active categories" on public.categories
  for select to anon, authenticated
  using (active = true or public.is_admin());

drop policy if exists "admins manage categories" on public.categories;
create policy "admins manage categories" on public.categories
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "public read pack components" on public.pack_components;
create policy "public read pack components" on public.pack_components
  for select to anon, authenticated
  using (true);

drop policy if exists "admins manage pack components" on public.pack_components;
create policy "admins manage pack components" on public.pack_components
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admins manage shipments" on public.shipments;
create policy "admins manage shipments" on public.shipments
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "users read own shipments" on public.shipments;
create policy "users read own shipments" on public.shipments
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = auth.uid()
    )
  );

grant all on table public.categories to anon, authenticated, service_role;
grant all on table public.pack_components to anon, authenticated, service_role;
grant all on table public.shipments to anon, authenticated, service_role;
