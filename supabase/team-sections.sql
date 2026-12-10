-- Team sections (Dentists, Hygienists, Dental Assistants, Administration):
-- run this once in Supabase → SQL Editor, after supabase/team.sql. Safe to run again.
-- The section names shown on the website live in src/data/teamSections.ts.

alter table public.team_members
  add column if not exists section text check (section is null or char_length(section) <= 40);
