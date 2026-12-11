-- Qwik database schema for Supabase Postgres.
-- Paste and run this entire file in the Supabase SQL Editor.

-- Enable pgcrypto if not already enabled (provides gen_random_uuid()).
create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Shops created by clinic/salon owners.
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  default_service_minutes integer not null default 10 check (default_service_minutes between 1 and 60),
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);

-- Customer queue tickets belonging to a shop.
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  token text not null unique check (char_length(trim(token)) > 0),
  number integer not null check (number >= 1),
  customer_name text not null check (char_length(trim(customer_name)) > 0),
  status text not null default 'waiting' check (status in ('waiting', 'called', 'done', 'skipped', 'left')),
  joined_at timestamptz not null default now(),
  called_at timestamptz,
  done_at timestamptz
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

-- Fast lookup of a shop by its public URL slug.
create index if not exists idx_shops_slug
  on public.shops (slug);

-- Fast queue queries by shop, ticket status, and ticket number.
create index if not exists idx_tickets_shop_status_number
  on public.tickets (shop_id, status, number);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.shops enable row level security;
alter table public.tickets enable row level security;

-- Owners can read and write only their own shops.
-- No policy is created for anon, so anonymous browser clients cannot access shops.
create policy "Owners can manage their own shops"
  on public.shops
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Owners can read and write only tickets belonging to their own shops.
-- No policy is created for anon, so customers must go through server route handlers.
create policy "Owners can manage tickets in their own shops"
  on public.tickets
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.shops s
      where s.id = tickets.shop_id
        and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.shops s
      where s.id = tickets.shop_id
        and s.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- 4. QUEUE FUNCTIONS (SECURITY DEFINER, SERVICE_ROLE ONLY)
-- ============================================================================

-- Atomically adds a customer to a shop's queue for today (Asia/Kolkata).
create or replace function public.join_queue(
  p_shop_id uuid,
  p_name text,
  p_token text
)
returns public.tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_shop public.shops%rowtype;
  v_waiting_count integer;
  v_today_start timestamptz;
  v_next_number integer;
  v_ticket public.tickets%rowtype;
begin
  -- Lock the shop row so concurrent joins cannot get duplicate numbers or exceed the limit.
  select *
    into v_shop
    from public.shops
   where id = p_shop_id
     for update;

  if not found then
    raise exception 'Shop not found';
  end if;

  if not v_shop.is_open then
    raise exception 'Queue is currently closed';
  end if;

  -- Enforce maximum of 100 waiting tickets per shop.
  select count(*)
    into v_waiting_count
    from public.tickets
   where shop_id = p_shop_id
     and status = 'waiting';

  if v_waiting_count >= 100 then
    raise exception 'Queue is full (maximum 100 waiting tickets)';
  end if;

  -- Compute midnight today in Asia/Kolkata as a timestamptz boundary.
  v_today_start := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';

  -- Ticket numbers start at 1 each day (Asia/Kolkata) per shop.
  select coalesce(max(number), 0) + 1
    into v_next_number
    from public.tickets
   where shop_id = p_shop_id
     and joined_at >= v_today_start
     and joined_at < v_today_start + interval '1 day';

  insert into public.tickets (shop_id, token, number, customer_name, status)
  values (p_shop_id, p_token, v_next_number, trim(p_name), 'waiting')
  returning * into v_ticket;

  return v_ticket;
end;
$$;

revoke all on function public.join_queue(uuid, text, text) from public, anon, authenticated;
grant execute on function public.join_queue(uuid, text, text) to service_role;

-- Atomically finishes any currently 'called' ticket and calls the lowest-numbered 'waiting' ticket.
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

  -- Pick the lowest-numbered waiting ticket.
  select id
    into v_next_id
    from public.tickets
   where shop_id = p_shop_id
     and status = 'waiting'
   order by number asc, joined_at asc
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
