-- Footer social icons: run this once in Supabase → SQL Editor.
-- Anyone can read the links (they're shown on the website); only admins
-- (rows in admin_users) can add, edit, reorder or remove them. Safe to run again.

create table if not exists public.social_links (
  id          uuid primary key default gen_random_uuid(),
  platform    text not null check (platform in ('facebook', 'instagram', 'x', 'tiktok', 'youtube', 'linkedin', 'website')),
  url         text not null check (url ~* '^https?://' and char_length(url) <= 500),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.social_links enable row level security;

drop policy if exists "Public can read social links" on public.social_links;
create policy "Public can read social links"
  on public.social_links for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins manage social links" on public.social_links;
create policy "Admins manage social links"
  on public.social_links for all
  to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

grant select on public.social_links to anon, authenticated;
grant insert, update, delete on public.social_links to authenticated;
