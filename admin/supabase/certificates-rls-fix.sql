-- Fix: certificate PDF upload / insert RLS
-- Error: "new row violates row-level security policy"
-- Run in Supabase SQL Editor (safe to re-run).

-- ---------------------------------------------------------------------------
-- 1) Storage bucket + admin upload policies (coa-documents)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 2) certificates table: explicit admin CRUD (unpublished rows included)
-- ---------------------------------------------------------------------------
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

notify pgrst, 'reload schema';
