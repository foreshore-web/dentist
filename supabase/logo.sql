-- Clinic logo: run this once in Supabase → SQL Editor.
-- Adds two optional columns to clinic_settings (a logo image link, or SVG code)
-- and a public "clinic-logo" storage bucket that only admins can upload to.
-- With neither set, the website shows the clinic name only. Safe to run again.

alter table public.clinic_settings
  add column if not exists logo_url text check (logo_url is null or char_length(logo_url) <= 1000),
  add column if not exists logo_svg text check (logo_svg is null or char_length(logo_svg) <= 100000);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clinic-logo', 'clinic-logo', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins upload clinic logo" on storage.objects;
create policy "Admins upload clinic logo"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'clinic-logo'
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );

drop policy if exists "Admins update clinic logo" on storage.objects;
create policy "Admins update clinic logo"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'clinic-logo'
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );

drop policy if exists "Admins delete clinic logo" on storage.objects;
create policy "Admins delete clinic logo"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'clinic-logo'
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );
