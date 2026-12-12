-- Migration 005: One-tap visit feedback rating (1 to 5).
-- Run this file in the Supabase SQL Editor before testing feedback.

alter table public.tickets
  add column if not exists rating smallint check (rating between 1 and 5);
