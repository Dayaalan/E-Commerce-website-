-- Row Level Security on every table. Writes to orders, stock and coupons go
-- through server code using the service role (which bypasses RLS).

alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.stores enable row level security;
alter table public.store_stock enable row level security;
alter table public.serviceable_pincodes enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.coupons enable row level security;
alter table public.banners enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.payment_events enable row level security;
alter table public.returns enable row level security;
alter table public.reviews enable row level security;
alter table public.service_requests enable row level security;
alter table public.store_visits enable row level security;

-- ---------- Profiles: users read/update their own; role is not user-writable ----------
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: admin update" on public.profiles
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- ---------- Owner-only tables ----------
create policy "addresses: owner all" on public.addresses
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "carts: owner all" on public.carts
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "cart_items: owner all" on public.cart_items
  for all to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));

create policy "wishlist: owner all" on public.wishlist_items
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- Public catalog: anyone reads active rows, admins manage ----------
create policy "categories: public read" on public.categories for select to anon, authenticated using (true);
create policy "categories: admin write" on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "brands: public read" on public.brands for select to anon, authenticated using (true);
create policy "brands: admin write" on public.brands for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "products: public read active" on public.products for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "products: admin write" on public.products for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "variants: public read" on public.product_variants for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.is_active or (select public.is_admin()))));
create policy "variants: admin write" on public.product_variants for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "images: public read" on public.product_images for select to anon, authenticated using (true);
create policy "images: admin write" on public.product_images for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "stores: public read" on public.stores for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "stores: admin write" on public.stores for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "store_stock: public read" on public.store_stock for select to anon, authenticated using (true);
create policy "store_stock: admin write" on public.store_stock for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "pincodes: public read" on public.serviceable_pincodes for select to anon, authenticated using (true);
create policy "pincodes: admin write" on public.serviceable_pincodes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "banners: public read active" on public.banners for select to anon, authenticated
  using ((is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) or (select public.is_admin()));
create policy "banners: admin write" on public.banners for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Coupons: never readable by clients; validated on the server ----------
create policy "coupons: admin all" on public.coupons for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Orders: owners read; only the server writes ----------
create policy "orders: read own or admin" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "orders: admin update" on public.orders for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "order_items: read own or admin" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))));

create policy "order_events: read own or admin" on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))));
create policy "order_events: admin insert" on public.order_events for insert to authenticated
  with check ((select public.is_admin()));

create policy "coupon_redemptions: admin read" on public.coupon_redemptions for select to authenticated
  using ((select public.is_admin()));

-- payment_events: no policies at all. Service role only.

-- ---------- Returns: owner requests on a delivered item; admin manages ----------
create policy "returns: read own or admin" on public.returns for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "returns: owner request" on public.returns for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'requested'
    and exists (
      select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
      where oi.id = order_item_id and o.user_id = (select auth.uid())
        and o.status in ('delivered', 'picked_up')
    )
  );
create policy "returns: admin update" on public.returns for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Reviews: public read; insert only by a verified buyer of that product ----------
create policy "reviews: public read published" on public.reviews for select to anon, authenticated
  using (is_published or user_id = (select auth.uid()) or (select public.is_admin()));
create policy "reviews: verified buyer insert" on public.reviews for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
      where oi.id = order_item_id and oi.product_id = reviews.product_id
        and o.user_id = (select auth.uid())
        and o.status in ('delivered', 'picked_up')
    )
  );
create policy "reviews: owner update" on public.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "reviews: owner or admin delete" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "reviews: admin moderate" on public.reviews for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- Users may not publish/unpublish or move a review to another order line.
revoke insert, update on public.reviews from anon, authenticated;
grant insert (product_id, user_id, order_item_id, rating, title, body, author_name) on public.reviews to authenticated;
grant update (rating, title, body, author_name, is_published) on public.reviews to authenticated;

-- ---------- Service requests (My Appliances) ----------
create policy "service: read own or admin" on public.service_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "service: owner create" on public.service_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'open'
    and exists (
      select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
      where oi.id = order_item_id and o.user_id = (select auth.uid())
    )
  );
create policy "service: admin update" on public.service_requests for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Store visits: anyone can book; owner/admin read ----------
create policy "visits: anyone book" on public.store_visits for insert to anon, authenticated
  with check ((user_id is null or user_id = (select auth.uid())) and visit_at > now());
create policy "visits: read own or admin" on public.store_visits for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Only admins may change a review's published flag.
create or replace function public.guard_review_publish()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  if new.is_published is distinct from old.is_published
     and current_user in ('anon', 'authenticated')
     and not public.is_admin() then
    raise exception 'only admins can moderate reviews' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger reviews_guard_publish before update on public.reviews
  for each row execute function public.guard_review_publish();
