-- Phase 4: order placement, payment confirmation, cancellation, invoices.
-- All order writes go through these security-definer functions, callable by the
-- service role only. The app computes prices on the server; place_order re-checks
-- them against the live catalog inside the same transaction as the stock decrement.

alter table public.order_items
  add column discount_paise bigint not null default 0 check (discount_paise >= 0);
alter table public.order_items
  add constraint order_items_discount_le_total check (discount_paise <= line_total_paise);

alter table public.orders add column paid_at timestamptz;
alter table public.orders add column delivered_at timestamptz;
alter table public.orders add column cancel_reason text check (char_length(cancel_reason) <= 300);
alter table public.orders add column place_of_supply char(2) check (place_of_supply ~ '^[0-9]{2}$');
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_pending_idx on public.orders (created_at) where status = 'pending_payment';

create sequence public.invoice_seq start 1;

-- Financial year label in IST, e.g. 2026-27.
create or replace function public.financial_year(ts timestamptz)
returns text language sql immutable
set search_path = ''
as $$
  select case
    when extract(month from ts at time zone 'Asia/Kolkata') >= 4
      then extract(year from ts at time zone 'Asia/Kolkata')::int::text || '-' ||
           right((extract(year from ts at time zone 'Asia/Kolkata')::int + 1)::text, 2)
    else (extract(year from ts at time zone 'Asia/Kolkata')::int - 1)::text || '-' ||
         right(extract(year from ts at time zone 'Asia/Kolkata')::int::text, 2)
  end
$$;

create or replace function public.assign_invoice_number(p_order_id uuid)
returns void language plpgsql security definer
set search_path = ''
as $$
begin
  update public.orders
    set invoice_number = 'ME/' || public.financial_year(now()) || '/' || lpad(nextval('public.invoice_seq')::text, 5, '0')
    where id = p_order_id and invoice_number is null;
end $$;

-- Log every status change and stamp delivery time.
create or replace function public.on_order_status_change()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.order_events (order_id, status, note) values (new.id, new.status, nullif(current_setting('app.order_note', true), ''));
    if new.status in ('delivered', 'picked_up') and new.delivered_at is null then
      new.delivered_at := now();
    end if;
  end if;
  return new;
end $$;
-- BEFORE trigger so delivered_at can be set on the same row.
create trigger orders_status_change before update of status on public.orders
  for each row execute function public.on_order_status_change();

/*
 * place_order(p jsonb) -> {id, order_number, status}
 * p = {
 *   user_id, payment_method ('razorpay'|'cod'), shipping_address (jsonb), place_of_supply,
 *   delivery_date, delivery_slot, notes,
 *   subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise, coupon_code,
 *   items: [{variant_id, quantity, unit_price_paise, discount_paise}]
 * }
 */
create or replace function public.place_order(p jsonb)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (p ->> 'user_id')::uuid;
  v_method public.payment_method := (p ->> 'payment_method')::public.payment_method;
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

  -- Validate each line against the live catalog (price, active).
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

  -- Coupon: lock the row so usage limits hold under concurrency.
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

  -- Atomic stock decrement (raises insufficient_stock:<variant>).
  perform public.decrement_stock(p -> 'items');

  insert into public.orders (
    user_id, status, payment_method, payment_status, fulfilment, shipping_address, place_of_supply,
    delivery_date, delivery_slot, notes, subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise,
    coupon_id, coupon_code
  ) values (
    v_user,
    (case when v_method = 'cod' then 'confirmed' else 'pending_payment' end)::public.order_status,
    v_method,
    (case when v_method = 'cod' then 'cod_due' else 'pending' end)::public.payment_status,
    'delivery',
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
    values (v_order.id, v_order.status, case when v_method = 'cod' then 'Order placed (cash on delivery)' else 'Order placed. Waiting for online payment.' end);

  if v_coupon.id is not null then
    insert into public.coupon_redemptions (coupon_id, order_id, user_id) values (v_coupon.id, v_order.id, v_user);
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;

  if v_method = 'cod' then
    perform public.assign_invoice_number(v_order.id);
  end if;

  -- Clear the server cart for this user.
  delete from public.cart_items where cart_id in (select id from public.carts where user_id = v_user);

  return jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number, 'status', v_order.status);
end $$;

create or replace function public.set_razorpay_order(p_order_id uuid, p_razorpay_order_id text)
returns void language sql security definer
set search_path = ''
as $$
  update public.orders set razorpay_order_id = p_razorpay_order_id
  where id = p_order_id and status = 'pending_payment' and razorpay_order_id is null;
$$;

/*
 * Restores stock and coupon usage, marks the order cancelled. Returns the payment to refund (if any).
 * Allowed only before dispatch. Idempotent: cancelling a cancelled order is a no-op.
 */
create or replace function public.cancel_order(p_order_id uuid, p_reason text)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if v_order.status = 'cancelled' then
    return jsonb_build_object('cancelled', false, 'already', true);
  end if;
  if v_order.status not in ('pending_payment', 'confirmed', 'packed') then
    raise exception 'not_cancellable' using errcode = 'P0001';
  end if;

  perform public.increment_stock(
    (select jsonb_agg(jsonb_build_object('variant_id', variant_id, 'quantity', quantity)) from public.order_items where order_id = p_order_id)
  );
  if v_order.coupon_id is not null then
    delete from public.coupon_redemptions where order_id = p_order_id;
    update public.coupons set used_count = greatest(used_count - 1, 0) where id = v_order.coupon_id;
  end if;

  perform set_config('app.order_note', left(coalesce(p_reason, ''), 300), true);
  update public.orders
    set status = 'cancelled', cancelled_at = now(), cancel_reason = left(p_reason, 300),
        payment_status = case when payment_status = 'pending' then 'failed'::public.payment_status else payment_status end
    where id = p_order_id;
  perform set_config('app.order_note', '', true);

  return jsonb_build_object(
    'cancelled', true,
    'refund_payment_id', case when v_order.payment_status = 'paid' then v_order.razorpay_payment_id end,
    'refund_paise', case when v_order.payment_status = 'paid' then v_order.total_paise else 0 end
  );
end $$;

-- Releases stock held by online orders that were never paid.
create or replace function public.expire_pending_orders(p_minutes int default 30)
returns int language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select id from public.orders
    where status = 'pending_payment' and created_at < now() - make_interval(mins => p_minutes)
    order by created_at
    for update skip locked
  loop
    perform public.cancel_order(r.id, 'Payment not completed in time');
    n := n + 1;
  end loop;
  return n;
end $$;

/*
 * Marks an online order paid. Idempotent; safe to call from both the browser callback and the webhook.
 * Returns the resulting state: 'confirmed', 'already_paid', 'paid_after_cancel' (needs refund) or 'amount_mismatch'.
 */
create or replace function public.confirm_payment(p_razorpay_order_id text, p_payment_id text, p_amount bigint)
returns text language plpgsql security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where razorpay_order_id = p_razorpay_order_id for update;
  if not found then return 'not_found'; end if;
  if v_order.payment_status = 'paid' then return 'already_paid'; end if;
  if p_amount is not null and p_amount <> v_order.total_paise then return 'amount_mismatch'; end if;

  if v_order.status = 'cancelled' then
    -- Paid after the hold expired: record the payment so it can be refunded.
    update public.orders set payment_status = 'paid', razorpay_payment_id = p_payment_id, paid_at = now() where id = v_order.id;
    insert into public.order_events (order_id, status, note) values (v_order.id, 'cancelled', 'Payment received after the order expired. Refund due.');
    return 'paid_after_cancel';
  end if;

  perform set_config('app.order_note', 'Payment received', true);
  update public.orders
    set status = 'confirmed', payment_status = 'paid', razorpay_payment_id = p_payment_id, paid_at = now()
    where id = v_order.id;
  perform set_config('app.order_note', '', true);
  perform public.assign_invoice_number(v_order.id);
  return 'confirmed';
end $$;

create or replace function public.mark_refunded(p_order_id uuid)
returns void language sql security definer
set search_path = ''
as $$
  update public.orders set payment_status = 'refunded' where id = p_order_id and payment_status = 'paid';
$$;

-- Returns: only within 7 days of delivery.
drop policy "returns: owner request" on public.returns;
create policy "returns: owner request" on public.returns for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'requested'
    and exists (
      select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
      where oi.id = order_item_id and o.user_id = (select auth.uid())
        and o.status in ('delivered', 'picked_up')
        and o.delivered_at > now() - interval '7 days'
    )
  );

revoke execute on function public.place_order(jsonb) from public, anon, authenticated;
revoke execute on function public.set_razorpay_order(uuid, text) from public, anon, authenticated;
revoke execute on function public.cancel_order(uuid, text) from public, anon, authenticated;
revoke execute on function public.expire_pending_orders(int) from public, anon, authenticated;
revoke execute on function public.confirm_payment(text, text, bigint) from public, anon, authenticated;
revoke execute on function public.mark_refunded(uuid) from public, anon, authenticated;
revoke execute on function public.assign_invoice_number(uuid) from public, anon, authenticated;
revoke execute on function public.on_order_status_change() from public, anon, authenticated;
grant execute on function public.place_order(jsonb) to service_role;
grant execute on function public.set_razorpay_order(uuid, text) to service_role;
grant execute on function public.cancel_order(uuid, text) to service_role;
grant execute on function public.expire_pending_orders(int) to service_role;
grant execute on function public.confirm_payment(text, text, bigint) to service_role;
grant execute on function public.mark_refunded(uuid) to service_role;
grant execute on function public.assign_invoice_number(uuid) to service_role;
