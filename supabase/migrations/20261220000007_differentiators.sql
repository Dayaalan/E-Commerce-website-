-- Phase 7: honest pricing (price history), same-day store pickup, pickup order steps.
-- Safe to run more than once.

-- ---------- Price history ----------
create table if not exists public.price_history (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  price_paise bigint not null check (price_paise >= 0),
  mrp_paise bigint check (mrp_paise >= 0),
  recorded_at timestamptz not null default now()
);
create index if not exists price_history_variant_idx on public.price_history (variant_id, recorded_at desc);
alter table public.price_history enable row level security;
drop policy if exists "price history: public read" on public.price_history;
create policy "price history: public read" on public.price_history for select to anon, authenticated using (true);

-- Every price or MRP change is recorded by the database itself, so the history cannot be edited from the app.
create or replace function public.record_price_change()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.price_paise is distinct from old.price_paise or new.mrp_paise is distinct from old.mrp_paise then
    insert into public.price_history (variant_id, price_paise, mrp_paise) values (new.id, new.price_paise, new.mrp_paise);
  end if;
  return new;
end $$;
revoke execute on function public.record_price_change() from public, anon, authenticated;
drop trigger if exists product_variants_price_history on public.product_variants;
create trigger product_variants_price_history after insert or update of price_paise, mrp_paise on public.product_variants
  for each row execute function public.record_price_change();

-- Start the history with today's prices (only for variants that have none yet).
insert into public.price_history (variant_id, price_paise, mrp_paise)
select v.id, v.price_paise, v.mrp_paise from public.product_variants v
where not exists (select 1 from public.price_history h where h.variant_id = v.id);

-- ---------- Store pickup ----------
create or replace function public.decrement_store_stock(p_store_id uuid, items jsonb)
returns void language plpgsql security definer
set search_path = ''
as $$
declare
  line record;
begin
  for line in
    select (e ->> 'variant_id')::uuid as variant_id, sum((e ->> 'quantity')::int) as quantity
    from jsonb_array_elements(items) e group by 1 order by 1
  loop
    update public.store_stock set quantity = quantity - line.quantity, updated_at = now()
      where store_id = p_store_id and variant_id = line.variant_id and quantity >= line.quantity;
    if not found then
      raise exception 'insufficient_store_stock:%', line.variant_id using errcode = 'P0001';
    end if;
  end loop;
end $$;
revoke execute on function public.decrement_store_stock(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.decrement_store_stock(uuid, jsonb) to service_role;

-- A cancelled pickup order puts its units back on the store's shelf (cancel_order restores the total).
create or replace function public.restore_store_stock()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' and new.fulfilment = 'store_pickup' then
    insert into public.store_stock (store_id, variant_id, quantity)
      select new.pickup_store_id, oi.variant_id, sum(oi.quantity) from public.order_items oi
      where oi.order_id = new.id and oi.variant_id is not null group by oi.variant_id
    on conflict (store_id, variant_id) do update set quantity = public.store_stock.quantity + excluded.quantity, updated_at = now();
  end if;
  return new;
end $$;
revoke execute on function public.restore_store_stock() from public, anon, authenticated;
drop trigger if exists orders_restore_store_stock on public.orders;
create trigger orders_restore_store_stock after update of status on public.orders
  for each row execute function public.restore_store_stock();

/*
 * place_order(p jsonb): as in phase 4, plus
 *   fulfilment ('delivery' | 'store_pickup', default 'delivery') and pickup_store_id.
 * Pickup orders need stock at that store, which is reserved in the same transaction, and pay no delivery charge.
 */
create or replace function public.place_order(p jsonb)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (p ->> 'user_id')::uuid;
  v_method public.payment_method := (p ->> 'payment_method')::public.payment_method;
  v_fulfilment public.fulfilment_type := coalesce(nullif(p ->> 'fulfilment', ''), 'delivery')::public.fulfilment_type;
  v_store uuid := nullif(p ->> 'pickup_store_id', '')::uuid;
  v_coupon public.coupons;
  v_order public.orders;
  v_sum bigint := 0;
  v_disc bigint := 0;
  v_count int := 0;
  line record;
begin
  perform public.expire_pending_orders(30);

  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'empty_cart' using errcode = 'P0001';
  end if;

  if v_fulfilment = 'store_pickup' then
    if v_store is null or not exists (select 1 from public.stores where id = v_store and is_active and same_day_pickup) then
      raise exception 'store_unavailable' using errcode = 'P0001';
    end if;
    if coalesce((p ->> 'shipping_paise')::bigint, 0) <> 0 then
      raise exception 'totals_mismatch' using errcode = 'P0001';
    end if;
  else
    v_store := null;
  end if;

  for line in
    select (e ->> 'variant_id')::uuid as variant_id,
           (e ->> 'quantity')::int as quantity,
           (e ->> 'unit_price_paise')::bigint as unit_price,
           coalesce((e ->> 'discount_paise')::bigint, 0) as discount,
           v.price_paise, pr.is_active
    from jsonb_array_elements(p -> 'items') e
    left join public.product_variants v on v.id = (e ->> 'variant_id')::uuid
    left join public.products pr on pr.id = v.product_id
  loop
    if line.price_paise is null or not line.is_active then
      raise exception 'unavailable:%', line.variant_id using errcode = 'P0001';
    end if;
    if line.price_paise <> line.unit_price then
      raise exception 'price_changed:%', line.variant_id using errcode = 'P0001';
    end if;
    v_sum := v_sum + line.unit_price * line.quantity;
    v_disc := v_disc + line.discount;
  end loop;

  if v_sum <> (p ->> 'subtotal_paise')::bigint or v_disc <> (p ->> 'discount_paise')::bigint then
    raise exception 'totals_mismatch' using errcode = 'P0001';
  end if;

  if coalesce(p ->> 'coupon_code', '') <> '' then
    select * into v_coupon from public.coupons where code = p ->> 'coupon_code' for update;
    if not found or not v_coupon.is_active or v_coupon.starts_at > now()
       or (v_coupon.ends_at is not null and v_coupon.ends_at <= now())
       or (v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit)
       or v_sum < v_coupon.min_order_paise then
      raise exception 'coupon_unavailable' using errcode = 'P0001';
    end if;
    select count(*) into v_count
      from public.coupon_redemptions r join public.orders o on o.id = r.order_id
      where r.coupon_id = v_coupon.id and r.user_id = v_user and o.status <> 'cancelled';
    if v_count >= v_coupon.per_user_limit then
      raise exception 'coupon_used' using errcode = 'P0001';
    end if;
  elsif v_disc <> 0 then
    raise exception 'totals_mismatch' using errcode = 'P0001';
  end if;

  perform public.decrement_stock(p -> 'items');
  if v_store is not null then
    perform public.decrement_store_stock(v_store, p -> 'items');
  end if;

  insert into public.orders (
    user_id, status, payment_method, payment_status, fulfilment, pickup_store_id, shipping_address, place_of_supply,
    delivery_date, delivery_slot, notes, subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise,
    coupon_id, coupon_code
  ) values (
    v_user,
    (case when v_method = 'cod' then 'confirmed' else 'pending_payment' end)::public.order_status,
    v_method,
    (case when v_method = 'cod' then 'cod_due' else 'pending' end)::public.payment_status,
    v_fulfilment,
    v_store,
    p -> 'shipping_address',
    p ->> 'place_of_supply',
    (p ->> 'delivery_date')::date,
    p ->> 'delivery_slot',
    nullif(p ->> 'notes', ''),
    v_sum, v_disc, (p ->> 'shipping_paise')::bigint, (p ->> 'tax_paise')::bigint, (p ->> 'total_paise')::bigint,
    v_coupon.id, v_coupon.code
  ) returning * into v_order;

  insert into public.order_items (
    order_id, product_id, variant_id, product_name, variant_name, sku, hsn_code, gst_rate,
    unit_price_paise, quantity, line_total_paise, discount_paise, warranty_months
  )
  select v_order.id, pr.id, v.id, pr.name, v.name, v.sku, pr.hsn_code, pr.gst_rate,
         (e ->> 'unit_price_paise')::bigint, (e ->> 'quantity')::int,
         (e ->> 'unit_price_paise')::bigint * (e ->> 'quantity')::int,
         coalesce((e ->> 'discount_paise')::bigint, 0), pr.warranty_months
  from jsonb_array_elements(p -> 'items') e
  join public.product_variants v on v.id = (e ->> 'variant_id')::uuid
  join public.products pr on pr.id = v.product_id;

  insert into public.order_events (order_id, status, note)
    values (v_order.id, v_order.status,
      case
        when v_method = 'cod' and v_fulfilment = 'store_pickup' then 'Order placed (pay at the store)'
        when v_method = 'cod' then 'Order placed (cash on delivery)'
        else 'Order placed. Waiting for online payment.'
      end);

  if v_coupon.id is not null then
    insert into public.coupon_redemptions (coupon_id, order_id, user_id) values (v_coupon.id, v_order.id, v_user);
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;

  if v_method = 'cod' then
    perform public.assign_invoice_number(v_order.id);
  end if;

  delete from public.cart_items where cart_id in (select id from public.carts where user_id = v_user);

  return jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number, 'status', v_order.status);
end $$;
revoke execute on function public.place_order(jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb) to service_role;

-- Pickup orders: confirmed -> packed -> ready_for_pickup -> picked_up (-> returned).
drop function if exists public.order_next_statuses(public.order_status);
create or replace function public.order_next_statuses(p_status public.order_status, p_fulfilment public.fulfilment_type default 'delivery')
returns public.order_status[] language sql immutable
set search_path = ''
as $$
  select case
    when p_fulfilment = 'store_pickup' then case p_status
      when 'confirmed' then array['packed']::public.order_status[]
      when 'packed' then array['ready_for_pickup']::public.order_status[]
      when 'ready_for_pickup' then array['picked_up']::public.order_status[]
      when 'picked_up' then array['returned']::public.order_status[]
      else array[]::public.order_status[]
    end
    else case p_status
      when 'confirmed' then array['packed']::public.order_status[]
      when 'packed' then array['shipped']::public.order_status[]
      when 'shipped' then array['out_for_delivery', 'delivered']::public.order_status[]
      when 'out_for_delivery' then array['delivered']::public.order_status[]
      when 'delivered' then array['returned']::public.order_status[]
      else array[]::public.order_status[]
    end
  end
$$;
grant execute on function public.order_next_statuses(public.order_status, public.fulfilment_type) to authenticated;

create or replace function public.admin_set_order_status(p_order_id uuid, p_status public.order_status, p_note text default null)
returns void language plpgsql security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_collected boolean;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not (p_status = any (public.order_next_statuses(v_order.status, v_order.fulfilment))) then
    raise exception 'invalid_transition:%->%', v_order.status, p_status using errcode = 'P0001';
  end if;
  -- Cash is collected on delivery or at the counter.
  v_collected := p_status in ('delivered', 'picked_up') and v_order.payment_status = 'cod_due';
  perform set_config('app.order_note', left(coalesce(p_note, ''), 300), true);
  update public.orders
    set status = p_status,
        payment_status = case when v_collected then 'paid'::public.payment_status else payment_status end,
        paid_at = case when v_collected then now() else paid_at end
    where id = p_order_id;
  perform set_config('app.order_note', '', true);
end $$;
revoke execute on function public.admin_set_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.admin_set_order_status(uuid, public.order_status, text) to authenticated;

-- Admin: mark store visits as handled.
alter table public.store_visits add column if not exists handled_at timestamptz;
drop policy if exists "visits: admin update" on public.store_visits;
create policy "visits: admin update" on public.store_visits for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create index if not exists store_visits_visit_idx on public.store_visits (visit_at);
-- Bookings arrive unhandled; only admins mark them handled.
drop policy if exists "visits: anyone book" on public.store_visits;
create policy "visits: anyone book" on public.store_visits for insert to anon, authenticated
  with check ((user_id is null or user_id = (select auth.uid())) and visit_at > now() and handled_at is null);
