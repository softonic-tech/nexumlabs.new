-- Nest-parity: affiliates, inventory ledger, certificates
-- Safe to re-run (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS)

-- ---------------------------------------------------------------------------
-- Orders: persist affiliate attribution
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists affiliate_code text not null default '';

create index if not exists orders_affiliate_code_idx
  on public.orders (affiliate_code)
  where affiliate_code <> '';

-- ---------------------------------------------------------------------------
-- Affiliates
-- ---------------------------------------------------------------------------
create table if not exists public.affiliates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country char(2) not null default 'ES',
  social_handle text not null default '',
  email text not null,
  code text not null,
  commission_bps int not null default 1500 check (commission_bps >= 0 and commission_bps <= 10000),
  login_enabled boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index if not exists affiliates_code_uidx
  on public.affiliates (lower(code))
  where deleted_at is null;

create unique index if not exists affiliates_email_uidx
  on public.affiliates (lower(email))
  where deleted_at is null;

create table if not exists public.affiliate_links (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.affiliates (id) on delete cascade,
  slug text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index if not exists affiliate_links_slug_uidx
  on public.affiliate_links (lower(slug))
  where deleted_at is null;

create table if not exists public.affiliate_link_clicks (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.affiliate_links (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists affiliate_link_clicks_link_id_idx
  on public.affiliate_link_clicks (link_id);

drop trigger if exists affiliates_set_updated_at on public.affiliates;
create trigger affiliates_set_updated_at
  before update on public.affiliates
  for each row execute function public.set_updated_at();

alter table public.affiliates enable row level security;
alter table public.affiliate_links enable row level security;
alter table public.affiliate_link_clicks enable row level security;

drop policy if exists "admins manage affiliates" on public.affiliates;
create policy "admins manage affiliates" on public.affiliates
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "partner read own affiliate" on public.affiliates;
create policy "partner read own affiliate" on public.affiliates
  for select to authenticated
  using (
    deleted_at is null
    and login_enabled = true
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "admins manage affiliate links" on public.affiliate_links;
create policy "admins manage affiliate links" on public.affiliate_links
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "partner read own links" on public.affiliate_links;
create policy "partner read own links" on public.affiliate_links
  for select to authenticated
  using (
    deleted_at is null
    and exists (
      select 1 from public.affiliates a
      where a.id = affiliate_id
        and a.deleted_at is null
        and a.login_enabled = true
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

drop policy if exists "anyone insert affiliate clicks" on public.affiliate_link_clicks;
create policy "anyone insert affiliate clicks" on public.affiliate_link_clicks
  for insert to anon, authenticated
  with check (true);

drop policy if exists "admins read affiliate clicks" on public.affiliate_link_clicks;
create policy "admins read affiliate clicks" on public.affiliate_link_clicks
  for select to authenticated
  using (public.is_admin());

drop policy if exists "partner read own clicks" on public.affiliate_link_clicks;
create policy "partner read own clicks" on public.affiliate_link_clicks
  for select to authenticated
  using (
    exists (
      select 1
      from public.affiliate_links l
      join public.affiliates a on a.id = l.affiliate_id
      where l.id = link_id
        and a.login_enabled = true
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

grant all on table public.affiliates to authenticated, service_role;
grant all on table public.affiliate_links to authenticated, service_role;
grant all on table public.affiliate_link_clicks to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Inventory ledger (stock lives on product_variants.stock)
-- Uses product_id + variant_key so it works even when variants have no uuid id.
-- ---------------------------------------------------------------------------
drop table if exists public.inventory_ledger cascade;

create table public.inventory_ledger (
  id uuid primary key default gen_random_uuid(),
  product_id text not null,
  variant_key text not null default '',
  movement text not null default 'ADJUSTMENT',
  quantity_delta int not null,
  resulting_on_hand int not null,
  reason text not null default '',
  actor_email text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists inventory_ledger_product_idx
  on public.inventory_ledger (product_id, variant_key, created_at desc);

alter table public.product_variants
  add column if not exists low_stock_threshold int not null default 5;

alter table public.inventory_ledger enable row level security;

drop policy if exists "admins manage inventory ledger" on public.inventory_ledger;
create policy "admins manage inventory ledger" on public.inventory_ledger
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant all on table public.inventory_ledger to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Certificates (public COA register)
-- ---------------------------------------------------------------------------
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  product_id text references public.products (id) on delete set null,
  sample text not null,
  lot_code text not null default '',
  purity_percent numeric(6, 2),
  laboratory text not null default '',
  verification_key text not null default '',
  verification_url text not null default '',
  file_url text not null default '',
  published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists certificates_sort_idx
  on public.certificates (sort_order asc, created_at desc);

drop trigger if exists certificates_set_updated_at on public.certificates;
create trigger certificates_set_updated_at
  before update on public.certificates
  for each row execute function public.set_updated_at();

alter table public.certificates enable row level security;

drop policy if exists "public read published certificates" on public.certificates;
create policy "public read published certificates" on public.certificates
  for select to anon, authenticated
  using (published = true and file_url <> '');

drop policy if exists "admins manage certificates" on public.certificates;
drop policy if exists "admins select certificates" on public.certificates;
drop policy if exists "admins insert certificates" on public.certificates;
drop policy if exists "admins update certificates" on public.certificates;
drop policy if exists "admins delete certificates" on public.certificates;

create policy "admins select certificates" on public.certificates
  for select to authenticated
  using (public.is_admin());

create policy "admins insert certificates" on public.certificates
  for insert to authenticated
  with check (public.is_admin());

create policy "admins update certificates" on public.certificates
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "admins delete certificates" on public.certificates
  for delete to authenticated
  using (public.is_admin());

grant all on table public.certificates to anon, authenticated, service_role;

-- Storage for certificate PDFs (same as coa-documents.sql)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'coa-documents',
  'coa-documents',
  true,
  10485760,
  array['application/pdf', 'image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read COA documents" on storage.objects;
create policy "Public read COA documents"
  on storage.objects for select
  to public
  using (bucket_id = 'coa-documents');

drop policy if exists "Admins upload COA documents" on storage.objects;
create policy "Admins upload COA documents"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'coa-documents' and public.is_admin());

drop policy if exists "Admins update COA documents" on storage.objects;
create policy "Admins update COA documents"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'coa-documents' and public.is_admin())
  with check (bucket_id = 'coa-documents' and public.is_admin());

drop policy if exists "Admins delete COA documents" on storage.objects;
create policy "Admins delete COA documents"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'coa-documents' and public.is_admin());

-- Partners can read orders attributed to their code
drop policy if exists "partner read attributed orders" on public.orders;
create policy "partner read attributed orders" on public.orders
  for select to authenticated
  using (
    affiliate_code <> ''
    and exists (
      select 1 from public.affiliates a
      where a.deleted_at is null
        and a.login_enabled = true
        and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        and lower(a.code) = lower(orders.affiliate_code)
    )
  );

notify pgrst, 'reload schema';
