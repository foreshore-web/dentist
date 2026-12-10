-- Team page: run this once in Supabase → SQL Editor, after the Full Setup SQL.
-- It creates the team_members table, a public "team-photos" storage bucket,
-- and security rules: anyone can read visible team members; only admins
-- (rows in admin_users) can add, edit, reorder or delete them and their photos.
-- Safe to run again.

create table if not exists public.team_members (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  title       text check (title is null or char_length(title) <= 120),
  bio         text check (bio is null or char_length(bio) <= 2000),
  image_url   text check (image_url is null or char_length(image_url) <= 1000),
  image_alt   text check (image_alt is null or char_length(image_alt) <= 300),
  sort_order  integer not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists team_members_sort_idx on public.team_members (sort_order, created_at);

alter table public.team_members enable row level security;

drop policy if exists "Public can read visible team members" on public.team_members;
create policy "Public can read visible team members"
  on public.team_members for select
  to anon, authenticated
  using (is_visible = true);

drop policy if exists "Admins manage team members" on public.team_members;
create policy "Admins manage team members"
  on public.team_members for all
  to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

grant select on public.team_members to anon, authenticated;
grant insert, update, delete on public.team_members to authenticated;

-- Photos: a public bucket (anyone can view a photo by its URL), 5 MB, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-photos', 'team-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins upload team photos" on storage.objects;
create policy "Admins upload team photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'team-photos'
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );

drop policy if exists "Admins update team photos" on storage.objects;
create policy "Admins update team photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'team-photos'
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );

drop policy if exists "Admins delete team photos" on storage.objects;
create policy "Admins delete team photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'team-photos'
    and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );
