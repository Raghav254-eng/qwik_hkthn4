-- Migration 003: No-show handling.
-- Run this file in the Supabase SQL Editor before testing no-show handling.

alter table public.tickets
  add column if not exists skipped_reason text;
