-- Migration 004: Read-only shareable tracking link.
-- Run this file in the Supabase SQL Editor before testing share links.

alter table public.tickets
  add column if not exists share_token text unique default replace(gen_random_uuid()::text, '-', '');
