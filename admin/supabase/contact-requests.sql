-- Storefront contact form submissions — run in Supabase SQL Editor.
-- Public can insert; only admins can read / update / delete.

create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  status text not null default 'new'
    check (status in ('new', 'read', 'replied', 'archived')),
  source text not null default 'contact_page',
  locale text,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contact_requests_created_at_idx
  on public.contact_requests (created_at desc);

create index if not exists contact_requests_status_idx
  on public.contact_requests (status);

alter table public.contact_requests enable row level security;

grant usage on schema public to anon, authenticated;
revoke all on table public.contact_requests from anon, authenticated;
grant insert on table public.contact_requests to anon, authenticated;
grant select, update, delete on table public.contact_requests to authenticated;

drop policy if exists "Anyone can submit contact" on public.contact_requests;
create policy "Anyone can submit contact" on public.contact_requests
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Admins read contact requests" on public.contact_requests;
create policy "Admins read contact requests" on public.contact_requests
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins update contact requests" on public.contact_requests;
create policy "Admins update contact requests" on public.contact_requests
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete contact requests" on public.contact_requests;
create policy "Admins delete contact requests" on public.contact_requests
  for delete
  to authenticated
  using (public.is_admin());
