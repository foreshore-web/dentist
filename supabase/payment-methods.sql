-- Payment methods shown in the footer: run this once in Supabase → SQL Editor.
-- Edited in Dashboard → Clinic settings → Payment methods. Safe to run again.

alter table public.clinic_settings
  add column if not exists payment_methods text[] not null
    default array['visa', 'mastercard', 'amex', 'debit', 'cash'];
