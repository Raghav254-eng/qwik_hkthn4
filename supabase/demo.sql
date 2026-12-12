-- Demo data script for Qwik.
-- Replace 'your-shop-slug' below with your shop's slug, then run in the Supabase SQL Editor.

do $$
declare
  v_slug text := 'your-shop-slug'; -- <-- Replace with your shop's slug
  v_shop_id uuid;
  v_today_start timestamptz;
  v_next_number integer;
  v_names text[] := array['Priya', 'Arun', 'Meena', 'Karthik', 'Divya'];
  v_name text;
  i integer := 0;
begin
  select id
    into v_shop_id
    from public.shops
   where slug = v_slug;

  if v_shop_id is null then
    raise exception 'Shop with slug "%" not found', v_slug;
  end if;

  -- Compute midnight today in Asia/Kolkata so numbering matches join_queue.
  v_today_start := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';

  select coalesce(max(number), 0) + 1
    into v_next_number
    from public.tickets
   where shop_id = v_shop_id
     and joined_at >= v_today_start
     and joined_at < v_today_start + interval '1 day';

  foreach v_name in array v_names loop
    insert into public.tickets (shop_id, token, number, customer_name, status, joined_at)
    values (
      v_shop_id,
      encode(gen_random_bytes(18), 'hex'),
      v_next_number + i,
      v_name,
      'waiting',
      now() - ((array_length(v_names, 1) - i) * interval '3 minutes')
    );
    i := i + 1;
  end loop;
end $$;

-- To clear all tickets for this shop later, run:
-- delete from public.tickets
-- where shop_id = (select id from public.shops where slug = 'your-shop-slug');
