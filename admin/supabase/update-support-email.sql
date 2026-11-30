-- Point live settings at support@tigerlabz.com
-- Run once in the Supabase SQL Editor.

update public.site_settings
set contact = jsonb_set(coalesce(contact, '{}'::jsonb), '{email}', '"support@tigerlabz.com"')
where id = 1
  and coalesce(contact->>'email', '') in ('', 'hello@tigerlabz.com', 'orders@tigerlabz.com');

update public.site_settings
set bank = jsonb_set(coalesce(bank, '{}'::jsonb), '{payId}', '"support@tigerlabz.com"')
where id = 1
  and coalesce(bank->>'payId', '') in ('hello@tigerlabz.com', 'orders@tigerlabz.com');
