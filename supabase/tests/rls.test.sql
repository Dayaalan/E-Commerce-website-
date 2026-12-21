-- RLS and function smoke tests. Run by scripts/db-verify.sh after migrations + seed.
\set ON_ERROR_STOP on
do $$ begin raise notice 'products: %', (select count(*) from public.products); end $$;
do $$ begin
  if (select count(*) from public.products) <> 40 then raise exception 'expected 40 products'; end if;
  if exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity) then
    raise exception 'table without RLS: %', (select string_agg(tablename, ',') from pg_tables where schemaname = 'public' and not rowsecurity);
  end if;
end $$;

-- Users
insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-000000000001', 'buyer@example.com'),
  ('00000000-0000-4000-a000-000000000002', 'other@example.com'),
  ('00000000-0000-4000-a000-000000000003', 'admin@example.com');
update public.profiles set role = 'admin' where id = '00000000-0000-4000-a000-000000000003';

-- Anonymous: can read catalog, not coupons
set role anon;
do $$ begin
  if (select count(*) from public.products) <> 40 then raise exception 'anon cannot read products'; end if;
  if (select count(*) from public.coupons) <> 0 then raise exception 'anon can read coupons'; end if;
  if (select count(*) from public.search_products('frige')) = 0 then raise exception 'typo search failed'; end if;
  if (select count(*) from public.search_products('washing machine')) = 0 then raise exception 'fts search failed'; end if;
end $$;
do $$ begin
  perform public.decrement_stock('[]'::jsonb);
  raise exception 'anon could call decrement_stock';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Buyer: cannot escalate role, can manage own address
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000001', false);
do $$ begin
  update public.profiles set role = 'admin' where id = '00000000-0000-4000-a000-000000000001';
  raise exception 'role escalation allowed';
exception when insufficient_privilege then null;
end $$;
update public.profiles set full_name = 'Test Buyer' where id = '00000000-0000-4000-a000-000000000001';
insert into public.addresses (user_id, full_name, phone, line1, city, state, pincode)
  values ('00000000-0000-4000-a000-000000000001', 'Test Buyer', '9000000000', '1 Test Street', 'Chennai', 'Tamil Nadu', '600017');
do $$ begin
  insert into public.addresses (user_id, full_name, phone, line1, city, state, pincode)
    values ('00000000-0000-4000-a000-000000000002', 'Mallory', '9000000000', '1 Test Street', 'Chennai', 'Tamil Nadu', '600017');
  raise exception 'inserted address for another user';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  if public.is_admin() then raise exception 'buyer is admin'; end if;
end $$;
reset role;

-- Server creates an order (service role), decrements stock atomically
set role service_role;
do $$
declare
  vid uuid := (select id from public.product_variants where sku = 'FRL-SOLO190');
  pid uuid := (select product_id from public.product_variants where sku = 'FRL-SOLO190');
  oid uuid;
  before int := (select stock from public.product_variants where sku = 'FRL-SOLO190');
begin
  perform public.decrement_stock(jsonb_build_array(jsonb_build_object('variant_id', vid, 'quantity', 2)));
  if (select stock from public.product_variants where id = vid) <> before - 2 then raise exception 'stock not decremented'; end if;
  begin
    perform public.decrement_stock(jsonb_build_array(jsonb_build_object('variant_id', vid, 'quantity', 9999)));
    raise exception 'oversell allowed';
  exception when raise_exception then
    if sqlerrm not like 'insufficient_stock:%' then raise; end if;
  end;
  insert into public.orders (id, user_id, payment_method, status, payment_status, shipping_address, subtotal_paise, total_paise)
    values ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', 'cod', 'delivered', 'paid', '{}'::jsonb, 1649000, 1649000)
    returning id into oid;
  insert into public.order_items (id, order_id, product_id, variant_id, product_name, variant_name, sku, hsn_code, gst_rate, unit_price_paise, quantity, line_total_paise)
    values ('00000000-0000-4000-c000-000000000001', oid, pid, vid, 'Fridge', 'Standard', 'FRL-SOLO190', '8418', 18, 1649000, 1, 1649000);
end $$;
reset role;

-- Other user cannot see buyer's order or review a product they did not buy
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000002', false);
do $$ begin
  if (select count(*) from public.orders) <> 0 then raise exception 'other user sees order'; end if;
  if (select count(*) from public.addresses) <> 0 then raise exception 'other user sees address'; end if;
  insert into public.reviews (product_id, user_id, order_item_id, rating)
    values ((select product_id from public.product_variants where sku = 'FRL-SOLO190'), '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-c000-000000000001', 5);
  raise exception 'unverified review allowed';
exception when insufficient_privilege then null;
end $$;

-- Verified buyer can review; rating aggregates; cannot self-publish after moderation
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000001', false);
insert into public.reviews (product_id, user_id, order_item_id, rating, title)
  values ((select product_id from public.product_variants where sku = 'FRL-SOLO190'), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', 4, 'Good');
do $$ begin
  if (select rating_count from public.products where slug = 'frostline-solo-190l-single-door') <> 1 then raise exception 'rating not aggregated'; end if;
  if (select count(*) from public.orders) <> 1 then raise exception 'buyer cannot see own order'; end if;
end $$;

-- Admin can read coupons and moderate
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000003', false);
do $$ begin
  if (select count(*) from public.coupons) <> 2 then raise exception 'admin cannot read coupons'; end if;
end $$;
update public.reviews set is_published = false where order_item_id = '00000000-0000-4000-c000-000000000001';
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000001', false);
do $$ begin
  update public.reviews set is_published = true where order_item_id = '00000000-0000-4000-c000-000000000001';
  raise exception 'buyer re-published moderated review';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Cart, wishlist and address book (phase 3)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000001', false);
insert into public.carts (user_id) values ('00000000-0000-4000-a000-000000000001');
insert into public.cart_items (cart_id, variant_id, quantity)
  values ((select id from public.carts), (select id from public.product_variants where sku = 'FRL-SOLO190'), 2);
insert into public.wishlist_items (user_id, product_id)
  values ('00000000-0000-4000-a000-000000000001', (select product_id from public.product_variants where sku = 'FRL-SOLO190'));
update public.addresses set is_default = true;
do $$ begin
  insert into public.addresses (user_id, full_name, phone, line1, city, state, pincode, is_default)
    values ('00000000-0000-4000-a000-000000000001', 'Test Buyer', '9000000000', '2 Test Street', 'Chennai', 'Tamil Nadu', '600017', true);
  raise exception 'two default addresses allowed';
exception when unique_violation then null;
end $$;
do $$ begin
  insert into public.coupons (code, type, value) values ('HACKER100', 'percent', 100);
  raise exception 'buyer created coupon';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000002', false);
do $$
declare buyer_cart uuid;
begin
  if (select count(*) from public.carts) <> 0 then raise exception 'other user sees cart'; end if;
  if (select count(*) from public.cart_items) <> 0 then raise exception 'other user sees cart items'; end if;
  if (select count(*) from public.wishlist_items) <> 0 then raise exception 'other user sees wishlist'; end if;
  reset role;
  buyer_cart := (select id from public.carts where user_id = '00000000-0000-4000-a000-000000000001');
  set role authenticated;
  begin
    insert into public.cart_items (cart_id, variant_id, quantity)
      values (buyer_cart, (select id from public.product_variants where sku = 'FRL-SOLO190'), 1);
    raise exception 'added to another user''s cart';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Catalog browse (phase 2)
set role anon;
do $$
declare r jsonb;
begin
  if (select count(*) from public.product_listing) <> 40 then raise exception 'listing view count'; end if;
  r := public.browse_products('{"category":"televisions","sort":"price-asc"}');
  if (r->>'total')::int <> 3 then raise exception 'category filter: %', r->>'total'; end if;
  if (r->'items'->0->>'price_paise')::bigint > (r->'items'->1->>'price_paise')::bigint then raise exception 'price sort'; end if;
  r := public.browse_products('{"category":"televisions","specs":{"Panel":["QLED","OLED"]}}');
  if (r->>'total')::int <> 2 then raise exception 'spec filter: %', r->>'total'; end if;
  r := public.browse_products('{"q":"frige","limit":3}');
  if (r->>'total')::int = 0 or jsonb_array_length(r->'items') > 3 then raise exception 'search browse'; end if;
  if (r->'items'->0->>'category_slug') <> 'refrigerators' then raise exception 'search relevance: %', r->'items'->0->>'slug'; end if;
  r := public.browse_products('{"department":"furniture","materials":["Fabric"],"max_width":250}');
  if (r->>'total')::int <> 1 then raise exception 'material+width: %', r->>'total'; end if;
  r := public.browse_products('{"brands":["voltix"],"min_price":2000000,"max_price":5000000,"limit":2,"offset":0}');
  if jsonb_array_length(r->'items') > 2 then raise exception 'limit'; end if;
end $$;
reset role;

-- Orders (phase 4): place, totals checks, coupon limits, payment idempotency, cancel restores stock
set role service_role;
do $$
declare
  vid uuid := (select id from public.product_variants where sku = 'FRL-SOLO190');
  price bigint := (select price_paise from public.product_variants where sku = 'FRL-SOLO190');
  before int := (select stock from public.product_variants where sku = 'FRL-SOLO190');
  base jsonb;
  r jsonb;
  oid uuid;
  st text;
begin
  base := jsonb_build_object(
    'user_id', '00000000-0000-4000-a000-000000000002', 'payment_method', 'razorpay',
    'shipping_address', '{"fullName":"T","line1":"x","city":"Thuraiyur","state":"Tamil Nadu","pincode":"621010","phone":"9000000000"}'::jsonb,
    'place_of_supply', '33', 'delivery_date', '2026-12-22', 'delivery_slot', '10am to 1pm',
    'subtotal_paise', price * 2, 'discount_paise', 50000, 'shipping_paise', 0, 'tax_paise', 0,
    'total_paise', price * 2 - 50000, 'coupon_code', 'WELCOME500',
    'items', jsonb_build_array(jsonb_build_object('variant_id', vid, 'quantity', 2, 'unit_price_paise', price, 'discount_paise', 50000)));

  -- Tampered price is rejected
  begin
    perform public.place_order(jsonb_set(base, '{items,0,unit_price_paise}', to_jsonb(price - 100)));
    raise exception 'tampered price accepted';
  exception when raise_exception then
    if sqlerrm not like 'price_changed:%' then raise; end if;
  end;
  -- Discount without coupon is rejected
  begin
    perform public.place_order(base - 'coupon_code');
    raise exception 'free discount accepted';
  exception when raise_exception then
    if sqlerrm <> 'totals_mismatch' then raise; end if;
  end;

  r := public.place_order(base);
  oid := (r ->> 'id')::uuid;
  if r ->> 'status' <> 'pending_payment' then raise exception 'online order status %', r ->> 'status'; end if;
  if (r ->> 'order_number') not like 'ME-%' then raise exception 'order number %', r ->> 'order_number'; end if;
  if (select stock from public.product_variants where id = vid) <> before - 2 then raise exception 'stock not held'; end if;
  if (select used_count from public.coupons where code = 'WELCOME500') <> 1 then raise exception 'coupon not counted'; end if;

  -- Same coupon again for the same user: per-user limit
  begin
    perform public.place_order(base);
    raise exception 'coupon reused';
  exception when raise_exception then
    if sqlerrm <> 'coupon_used' then raise; end if;
  end;

  perform public.set_razorpay_order(oid, 'order_TEST1');
  if public.confirm_payment('order_TEST1', 'pay_TEST1', 1) <> 'amount_mismatch' then raise exception 'amount not checked'; end if;
  st := public.confirm_payment('order_TEST1', 'pay_TEST1', price * 2 - 50000);
  if st <> 'confirmed' then raise exception 'confirm: %', st; end if;
  if public.confirm_payment('order_TEST1', 'pay_TEST1', price * 2 - 50000) <> 'already_paid' then raise exception 'not idempotent'; end if;
  if (select invoice_number from public.orders where id = oid) not like 'ME/20__-__/00001' then raise exception 'invoice number'; end if;
  if (select count(*) from public.order_events where order_id = oid) <> 2 then raise exception 'events not logged'; end if;

  r := public.cancel_order(oid, 'Changed my mind');
  if (r ->> 'refund_paise')::bigint <> price * 2 - 50000 or r ->> 'refund_payment_id' <> 'pay_TEST1' then raise exception 'refund info %', r; end if;
  if (select stock from public.product_variants where id = vid) <> before then raise exception 'stock not restored'; end if;
  if (select used_count from public.coupons where code = 'WELCOME500') <> 0 then raise exception 'coupon not released'; end if;
  if (public.cancel_order(oid, 'again') ->> 'already')::boolean is not true then raise exception 'cancel not idempotent'; end if;

  -- COD order is confirmed with an invoice; stale unpaid orders expire
  r := public.place_order(jsonb_set(base - 'coupon_code', '{payment_method}', '"cod"') || jsonb_build_object('discount_paise', 0, 'total_paise', price,
         'items', jsonb_build_array(jsonb_build_object('variant_id', vid, 'quantity', 1, 'unit_price_paise', price))) || jsonb_build_object('subtotal_paise', price));
  if r ->> 'status' <> 'confirmed' then raise exception 'cod status'; end if;
  r := public.place_order(jsonb_set(base - 'coupon_code', '{payment_method}', '"razorpay"') || jsonb_build_object('discount_paise', 0, 'total_paise', price, 'subtotal_paise', price,
         'items', jsonb_build_array(jsonb_build_object('variant_id', vid, 'quantity', 1, 'unit_price_paise', price))));
  update public.orders set created_at = now() - interval '2 hours' where id = (r ->> 'id')::uuid;
  if public.expire_pending_orders(30) <> 1 then raise exception 'stale order not expired'; end if;
  if (select stock from public.product_variants where id = vid) <> before - 1 then raise exception 'expired hold not released'; end if;
end $$;
reset role;

-- Buyer can read own order lines but cannot place orders directly
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000002', false);
do $$ begin
  if (select count(*) from public.orders) <> 3 then raise exception 'buyer order visibility: %', (select count(*) from public.orders); end if;
  perform public.place_order('{}'::jsonb);
  raise exception 'client called place_order';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Admin (phase 5): dashboard and status transitions are admin-only and validated
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000002', false);
do $$ begin
  perform public.admin_dashboard(30);
  raise exception 'buyer read dashboard';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  perform public.admin_set_order_status((select id from public.orders where status = 'confirmed' limit 1), 'packed');
  raise exception 'buyer changed status';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000003', false);
do $$
declare
  d jsonb := public.admin_dashboard(7);
  oid uuid := (select id from public.orders where status = 'confirmed' and payment_method = 'cod' limit 1);
begin
  if jsonb_array_length(d -> 'series') <> 7 then raise exception 'series length %', jsonb_array_length(d -> 'series'); end if;
  if (d ->> 'orders')::int < 1 then raise exception 'dashboard orders'; end if;
  begin
    perform public.admin_set_order_status(oid, 'delivered');
    raise exception 'skipped steps allowed';
  exception when raise_exception then
    if sqlerrm not like 'invalid_transition:%' then raise; end if;
  end;
  perform public.admin_set_order_status(oid, 'packed', 'Packed at showroom');
  perform public.admin_set_order_status(oid, 'shipped');
  perform public.admin_set_order_status(oid, 'delivered');
  if (select payment_status from public.orders where id = oid) <> 'paid' then raise exception 'cod not marked paid'; end if;
  if (select delivered_at from public.orders where id = oid) is null then raise exception 'delivered_at not set'; end if;
  if not exists (select 1 from public.order_events where order_id = oid and note = 'Packed at showroom') then raise exception 'note not logged'; end if;
end $$;
-- Admin manages catalog, coupons and banners through RLS
update public.product_variants set stock = stock + 1 where sku = 'FRL-SOLO190';
insert into public.coupons (code, description, type, value) values ('ADMIN10', 'Test', 'percent', 10);
update public.banners set is_active = false where true;
reset role;

-- Phase 7: price history, store pickup reserves and restores shelf stock, pickup steps
do $$
declare
  vid uuid := (select v.id from public.product_variants v join public.store_stock s on s.variant_id = v.id where s.quantity >= 2 and v.stock >= 2 limit 1);
  sid uuid := (select store_id from public.store_stock where variant_id = (select v.id from public.product_variants v join public.store_stock s on s.variant_id = v.id where s.quantity >= 2 and v.stock >= 2 limit 1) limit 1);
  price bigint;
  shelf int;
  r jsonb;
  p jsonb;
begin
  select price_paise into price from public.product_variants where id = vid;
  select quantity into shelf from public.store_stock where store_id = sid and variant_id = vid;
  if not exists (select 1 from public.price_history where variant_id = vid) then raise exception 'price history not started'; end if;
  update public.product_variants set price_paise = price_paise + 100 where id = vid;
  if (select count(*) from public.price_history where variant_id = vid) < 2 then raise exception 'price change not recorded'; end if;
  update public.product_variants set price_paise = price where id = vid;

  p := jsonb_build_object('user_id', '00000000-0000-4000-a000-000000000002', 'payment_method', 'cod', 'fulfilment', 'store_pickup', 'pickup_store_id', sid,
    'shipping_address', '{"fullName":"Pickup Test","phone":"9876543210","line1":"1 Main Rd","city":"Thuraiyur","state":"Tamil Nadu","pincode":"621010"}'::jsonb,
    'place_of_supply', '33', 'subtotal_paise', price * 2, 'discount_paise', 0, 'shipping_paise', 0, 'tax_paise', 0, 'total_paise', price * 2,
    'items', jsonb_build_array(jsonb_build_object('variant_id', vid, 'quantity', 2, 'unit_price_paise', price)));
  r := public.place_order(p);
  if (select quantity from public.store_stock where store_id = sid and variant_id = vid) <> shelf - 2 then raise exception 'shelf stock not reserved'; end if;
  if (select fulfilment from public.orders where id = (r ->> 'id')::uuid) <> 'store_pickup' then raise exception 'fulfilment not saved'; end if;
  perform public.cancel_order((r ->> 'id')::uuid, 'test');
  if (select quantity from public.store_stock where store_id = sid and variant_id = vid) <> shelf then raise exception 'shelf stock not restored'; end if;

  begin
    perform public.place_order(jsonb_set(p, '{items,0,quantity}', to_jsonb(shelf + 1)) || jsonb_build_object('subtotal_paise', price * (shelf + 1), 'total_paise', price * (shelf + 1)));
    raise exception 'pickup beyond shelf stock allowed';
  exception when raise_exception then
    if sqlerrm not like 'insufficient%' then raise; end if;
  end;
  begin
    perform public.place_order(p || jsonb_build_object('shipping_paise', 5000, 'total_paise', price * 2 + 5000));
    raise exception 'pickup with delivery charge allowed';
  exception when raise_exception then
    if sqlerrm <> 'totals_mismatch' then raise; end if;
  end;
  if public.order_next_statuses('packed', 'store_pickup') <> array['ready_for_pickup']::public.order_status[] then raise exception 'pickup steps'; end if;
  if public.order_next_statuses('packed') <> array['shipped']::public.order_status[] then raise exception 'delivery steps'; end if;
end $$;

-- Phase 7: anyone can book a future store visit, never a past or pre-handled one; only admins mark handled
set role anon;
insert into public.store_visits (store_id, name, phone, visit_at)
  values ((select id from public.stores where slug = 'thuraiyur'), 'Test Visitor', '9876543210', now() + interval '1 day');
do $$ begin
  insert into public.store_visits (store_id, name, phone, visit_at)
    values ((select id from public.stores where slug = 'thuraiyur'), 'Past Visitor', '9876543210', now() - interval '1 day');
  raise exception 'anon booked a past visit';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  insert into public.store_visits (store_id, name, phone, visit_at, handled_at)
    values ((select id from public.stores where slug = 'thuraiyur'), 'Sneaky', '9876543210', now() + interval '1 day', now());
  raise exception 'anon booked a pre-handled visit';
exception when insufficient_privilege then null;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000002', false);
do $$ begin
  if (select count(*) from public.store_visits) <> 0 then raise exception 'buyer can read others visits'; end if;
  update public.store_visits set handled_at = now();
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000003', false);
do $$ begin
  if (select count(*) from public.store_visits where handled_at is not null) <> 0 then raise exception 'buyer marked a visit handled'; end if;
  update public.store_visits set handled_at = now() where name = 'Test Visitor';
  if (select count(*) from public.store_visits where handled_at is not null) <> 1 then raise exception 'admin cannot mark visit handled'; end if;
end $$;
reset role;

do $$ begin raise notice 'ALL DB CHECKS PASSED'; end $$;
