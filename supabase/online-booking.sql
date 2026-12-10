-- Online booking on/off switch: run this once in Supabase → SQL Editor.
-- Adds clinic_settings.online_booking_enabled (on by default) and a database rule
-- that refuses new website requests while it is off, so the switch can't be
-- bypassed by calling the API directly. Admins are not blocked. Safe to run again.

alter table public.clinic_settings
  add column if not exists online_booking_enabled boolean not null default true;

create or replace function public.enforce_online_booking_enabled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.admin_users a where a.user_id = auth.uid()) then
    return new;
  end if;
  if exists (
    select 1 from public.clinic_settings s
    where s.online_booking_enabled = false
  ) then
    raise exception 'Online booking is turned off right now. Please call the clinic to book.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_online_booking_enabled on public.appointments;
create trigger appointments_online_booking_enabled
  before insert on public.appointments
  for each row execute function public.enforce_online_booking_enabled();
