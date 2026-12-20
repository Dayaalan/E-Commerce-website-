-- Phase 5: admin. Status changes and the dashboard go through functions that check
-- public.is_admin() themselves; everything else uses the admin RLS policies.

-- Valid forward moves for the shop team. Cancellation uses cancel_order() (restores stock, refunds).
create or replace function public.order_next_statuses(p_status public.order_status)
returns public.order_status[] language sql immutable
set search_path = ''
as $$
  select case p_status
    when 'confirmed' then array['packed']::public.order_status[]
    when 'packed' then array['shipped']::public.order_status[]
    when 'shipped' then array['out_for_delivery', 'delivered']::public.order_status[]
    when 'out_for_delivery' then array['delivered']::public.order_status[]
    when 'delivered' then array['returned']::public.order_status[]
    else array[]::public.order_status[]
  end
$$;

create or replace function public.admin_set_order_status(p_order_id uuid, p_status public.order_status, p_note text default null)
returns void language plpgsql security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not (p_status = any (public.order_next_statuses(v_order.status))) then
    raise exception 'invalid_transition:%->%', v_order.status, p_status using errcode = 'P0001';
  end if;
  perform set_config('app.order_note', left(coalesce(p_note, ''), 300), true);
  update public.orders
    set status = p_status,
        -- Cash collected on delivery.
        payment_status = case when p_status = 'delivered' and payment_status = 'cod_due' then 'paid'::public.payment_status else payment_status end,
        paid_at = case when p_status = 'delivered' and payment_status = 'cod_due' then now() else paid_at end
    where id = p_order_id;
  perform set_config('app.order_note', '', true);
end $$;

/*
 * Dashboard numbers for the last p_days (IST calendar days, today included), with the
 * previous period for comparison. "Sales" = orders that are not cancelled and not awaiting payment.
 */
create or replace function public.admin_dashboard(p_days int default 30)
returns jsonb language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_from date := v_today - (v_days - 1);
  v_prev date := v_from - v_days;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;

  with sales as (
    select o.*, (o.created_at at time zone 'Asia/Kolkata')::date as day
    from public.orders o
    where o.status not in ('cancelled', 'pending_payment')
      and (o.created_at at time zone 'Asia/Kolkata')::date >= v_prev
  )
  select jsonb_build_object(
    'days', v_days,
    'from', v_from,
    'revenue', coalesce((select sum(total_paise) from sales where day >= v_from), 0),
    'orders', (select count(*) from sales where day >= v_from),
    'prev_revenue', coalesce((select sum(total_paise) from sales where day < v_from), 0),
    'prev_orders', (select count(*) from sales where day < v_from),
    'cod_orders', (select count(*) from sales where day >= v_from and payment_method = 'cod'),
    'series', (
      select jsonb_agg(jsonb_build_object('day', d::date, 'revenue', coalesce(s.revenue, 0), 'orders', coalesce(s.orders, 0)) order by d)
      from generate_series(v_from, v_today, interval '1 day') d
      left join (select day, sum(total_paise) revenue, count(*) orders from sales group by day) s on s.day = d::date
    ),
    'to_process', (select count(*) from public.orders where status in ('confirmed', 'packed')),
    'awaiting_payment', (select count(*) from public.orders where status = 'pending_payment'),
    'open_returns', (select count(*) from public.returns where status in ('requested', 'approved', 'picked_up')),
    'refunds_due', (select count(*) from public.orders where status = 'cancelled' and payment_status = 'paid'),
    'low_stock', (
      select coalesce(jsonb_agg(x order by x.stock, x.name), '[]'::jsonb) from (
        select v.id, v.sku, v.stock, p.name || case when v.name <> 'Standard' then ' (' || v.name || ')' else '' end as name, p.id as product_id
        from public.product_variants v join public.products p on p.id = v.product_id
        where p.is_active and v.stock <= 3
        order by v.stock, p.name
        limit 10
      ) x
    ),
    'top_products', (
      select coalesce(jsonb_agg(x order by x.units desc), '[]'::jsonb) from (
        select oi.product_id, max(oi.product_name) as name, sum(oi.quantity) as units, sum(oi.line_total_paise - oi.discount_paise) as revenue
        from public.order_items oi join sales s on s.id = oi.order_id
        where s.day >= v_from
        group by oi.product_id
        order by units desc, revenue desc
        limit 5
      ) x
    )
  ) into result;
  return result;
end $$;

revoke execute on function public.admin_set_order_status(uuid, public.order_status, text) from public, anon;
revoke execute on function public.admin_dashboard(int) from public, anon;
grant execute on function public.admin_set_order_status(uuid, public.order_status, text) to authenticated;
grant execute on function public.admin_dashboard(int) to authenticated;
grant execute on function public.order_next_statuses(public.order_status) to authenticated;

create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists variants_low_stock_idx on public.product_variants (stock) where stock <= 3;

-- Product image storage (public read, admin write). Skipped where Supabase Storage is absent (local tests).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('product-images', 'product-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
      on conflict (id) do nothing;
    execute $p$drop policy if exists "product images: public read" on storage.objects$p$;
    execute $p$drop policy if exists "product images: admin write" on storage.objects$p$;
    execute $p$drop policy if exists "product images: admin delete" on storage.objects$p$;
    execute $p$create policy "product images: public read" on storage.objects for select to anon, authenticated
      using (bucket_id = 'product-images')$p$;
    execute $p$create policy "product images: admin write" on storage.objects for insert to authenticated
      with check (bucket_id = 'product-images' and (select public.is_admin()))$p$;
    execute $p$create policy "product images: admin delete" on storage.objects for delete to authenticated
      using (bucket_id = 'product-images' and (select public.is_admin()))$p$;
  end if;
end $$;
