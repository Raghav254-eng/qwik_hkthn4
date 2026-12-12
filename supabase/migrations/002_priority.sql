-- Migration 002: Priority tickets (elderly, emergency).
-- Run this file in the Supabase SQL Editor before testing priority tickets.

-- 1. Add is_priority flag to tickets (safe if re-run).
alter table public.tickets
  add column if not exists is_priority boolean not null default false;

-- 2. Replace call_next so priority waiting tickets are called before non-priority ones,
--    then by lowest ticket number.
create or replace function public.call_next(p_shop_id uuid)
returns setof public.tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_next_id uuid;
begin
  -- Lock the shop row to serialize concurrent call_next requests for this shop.
  perform 1
    from public.shops
   where id = p_shop_id
     for update;

  -- Complete any ticket currently being served.
  update public.tickets
     set status = 'done',
         done_at = now()
   where shop_id = p_shop_id
     and status = 'called';

  -- Pick the highest-priority, lowest-numbered waiting ticket.
  select id
    into v_next_id
    from public.tickets
   where shop_id = p_shop_id
     and status = 'waiting'
   order by is_priority desc, number asc, joined_at asc
   limit 1
     for update skip locked;

  if v_next_id is null then
    return;
  end if;

  return query
  update public.tickets
     set status = 'called',
         called_at = now()
   where id = v_next_id
  returning *;
end;
$$;

revoke all on function public.call_next(uuid) from public, anon, authenticated;
grant execute on function public.call_next(uuid) to service_role;
