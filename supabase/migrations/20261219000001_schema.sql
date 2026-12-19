-- Phase 1 schema. Money is integer paise. Prices are GST-inclusive.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------- Enums ----------
create type public.user_role as enum ('customer', 'admin');
create type public.department as enum ('electronics', 'appliances', 'furniture');
create type public.order_status as enum (
  'pending_payment', 'confirmed', 'packed', 'shipped', 'out_for_delivery',
  'delivered', 'ready_for_pickup', 'picked_up', 'cancelled', 'returned'
);
create type public.payment_method as enum ('razorpay', 'cod');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded', 'cod_due');
create type public.fulfilment_type as enum ('delivery', 'store_pickup');
create type public.coupon_type as enum ('percent', 'flat');
create type public.return_status as enum ('requested', 'approved', 'rejected', 'picked_up', 'refunded');
create type public.service_status as enum ('open', 'scheduled', 'in_progress', 'resolved', 'cancelled');

-- ---------- Helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Immutable wrapper so unaccent can be used in generated columns / indexes.
create or replace function public.immutable_unaccent(text)
returns text language sql immutable parallel safe strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

-- ---------- Users ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (phone ~ '^\+?[0-9 ]{10,15}$'),
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null default 'Home' check (char_length(label) <= 40),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9 ]{10,15}$'),
  line1 text not null check (char_length(line1) between 3 and 200),
  line2 text check (char_length(line2) <= 200),
  landmark text check (char_length(landmark) <= 120),
  city text not null check (char_length(city) between 2 and 80),
  state text not null check (char_length(state) between 2 and 80),
  pincode char(6) not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default on public.addresses (user_id) where is_default;
create trigger addresses_updated_at before update on public.addresses
  for each row execute function public.set_updated_at();

-- ---------- Catalog ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  department public.department not null,
  parent_id uuid references public.categories (id) on delete set null,
  description text,
  image_url text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 2 and 160),
  brand_id uuid not null references public.brands (id),
  category_id uuid not null references public.categories (id),
  summary text not null default '',
  description text not null default '',
  highlights text[] not null default '{}',
  specs jsonb not null default '{}'::jsonb check (jsonb_typeof(specs) = 'object'),
  material text,
  warranty_months int not null default 12 check (warranty_months between 0 and 240),
  -- Physical size for "Will it fit?" (cm) and delivery planning.
  width_cm numeric(6,1) check (width_cm > 0),
  height_cm numeric(6,1) check (height_cm > 0),
  depth_cm numeric(6,1) check (depth_cm > 0),
  weight_kg numeric(6,1) check (weight_kg > 0),
  -- Running-cost calculator inputs.
  power_watts int check (power_watts >= 0),
  annual_kwh int check (annual_kwh >= 0),
  energy_star_rating smallint check (energy_star_rating between 1 and 5),
  -- Tax.
  gst_rate numeric(4,2) not null default 18 check (gst_rate in (0, 5, 12, 18, 28)),
  hsn_code text not null default '8528' check (hsn_code ~ '^[0-9]{4,8}$'),
  -- 3D / AR assets (phase 6/7).
  model_glb_url text,
  model_usdz_url text,
  has_360 boolean not null default false,
  is_large_item boolean not null default false,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  rating_avg numeric(2,1) not null default 0 check (rating_avg between 0 and 5),
  rating_count int not null default 0 check (rating_count >= 0),
  search_text text not null default '',
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', public.immutable_unaccent(coalesce(name, ''))), 'A') ||
    setweight(to_tsvector('english', public.immutable_unaccent(coalesce(search_text, ''))), 'B') ||
    setweight(to_tsvector('english', public.immutable_unaccent(coalesce(summary, ''))), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id) where is_active;
create index products_brand_idx on public.products (brand_id) where is_active;
create index products_search_idx on public.products using gin (search_vector);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index products_specs_idx on public.products using gin (specs jsonb_path_ops);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  name text not null default 'Standard',
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  price_paise bigint not null check (price_paise > 0),
  -- Only a genuine printed MRP. Never inflated to fake a discount.
  mrp_paise bigint check (mrp_paise is null or mrp_paise >= price_paise),
  stock int not null default 0 check (stock >= 0),
  is_default boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants (product_id);
create index product_variants_price_idx on public.product_variants (price_paise);
create unique index product_variants_one_default on public.product_variants (product_id) where is_default;
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete cascade,
  url text not null,
  alt text not null,
  width int not null default 1200,
  height int not null default 1200,
  sort_order int not null default 0
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- ---------- Stores, stock and delivery ----------
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  address text not null,
  pincode char(6) not null,
  phone text not null,
  hours text not null,
  lat numeric(9,6),
  lng numeric(9,6),
  same_day_pickup boolean not null default true,
  is_active boolean not null default true
);

create table public.store_stock (
  store_id uuid not null references public.stores (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (store_id, variant_id)
);
create index store_stock_variant_idx on public.store_stock (variant_id);

create table public.serviceable_pincodes (
  pincode char(6) primary key check (pincode ~ '^[1-9][0-9]{5}$'),
  area text not null,
  city text not null,
  delivery_days smallint not null default 2 check (delivery_days between 0 and 30),
  large_item_days smallint not null default 4 check (large_item_days between 0 and 30),
  cod_available boolean not null default true,
  shipping_paise bigint not null default 0 check (shipping_paise >= 0)
);

-- ---------- Engagement ----------
create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);

create table public.cart_items (
  cart_id uuid not null references public.carts (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity int not null check (quantity between 1 and 10),
  added_at timestamptz not null default now(),
  primary key (cart_id, variant_id)
);

create table public.wishlist_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{4,20}$'),
  description text not null,
  type public.coupon_type not null,
  value int not null check (value > 0),
  min_order_paise bigint not null default 0 check (min_order_paise >= 0),
  max_discount_paise bigint check (max_discount_paise > 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  usage_limit int check (usage_limit > 0),
  per_user_limit int not null default 1 check (per_user_limit > 0),
  used_count int not null default 0 check (used_count >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (type <> 'percent' or value <= 90),
  check (ends_at is null or ends_at > starts_at)
);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text not null,
  image_alt text not null,
  href text not null default '/',
  cta_label text not null default 'Shop now',
  sort_order int not null default 0,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz
);

-- ---------- Orders ----------
create sequence public.order_number_seq start 10001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('MHE-' || nextval('public.order_number_seq')::text),
  user_id uuid not null references auth.users (id) on delete restrict,
  status public.order_status not null default 'pending_payment',
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  fulfilment public.fulfilment_type not null default 'delivery',
  pickup_store_id uuid references public.stores (id),
  shipping_address jsonb,
  delivery_slot text,
  delivery_date date,
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  shipping_paise bigint not null default 0 check (shipping_paise >= 0),
  tax_paise bigint not null default 0 check (tax_paise >= 0), -- GST included in total, for invoice
  total_paise bigint not null check (total_paise >= 0),
  coupon_id uuid references public.coupons (id),
  coupon_code text,
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  invoice_number text unique,
  notes text check (char_length(notes) <= 500),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_paise = subtotal_paise - discount_paise + shipping_paise),
  check ((fulfilment = 'store_pickup') = (pickup_store_id is not null)),
  check (fulfilment = 'store_pickup' or shipping_address is not null)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id),
  variant_id uuid not null references public.product_variants (id),
  product_name text not null,
  variant_name text not null,
  sku text not null,
  hsn_code text not null,
  gst_rate numeric(4,2) not null,
  unit_price_paise bigint not null check (unit_price_paise > 0),
  quantity int not null check (quantity between 1 and 10),
  line_total_paise bigint not null,
  warranty_months int not null default 12,
  check (line_total_paise = unit_price_paise * quantity)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  note text,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.coupon_redemptions (
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (coupon_id, order_id)
);
create index coupon_redemptions_user_idx on public.coupon_redemptions (coupon_id, user_id);

-- Razorpay webhook idempotency: one row per event id.
create table public.payment_events (
  event_id text primary key,
  event_type text not null,
  razorpay_order_id text,
  payload jsonb not null,
  processed_at timestamptz not null default now()
);

create table public.returns (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null unique references public.order_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 1000),
  status public.return_status not null default 'requested',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger returns_updated_at before update on public.returns
  for each row execute function public.set_updated_at();

-- ---------- Reviews (verified buyers only) ----------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  title text check (char_length(title) <= 120),
  body text check (char_length(body) <= 2000),
  author_name text not null default 'Verified buyer',
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index reviews_product_idx on public.reviews (product_id, created_at desc) where is_published;

-- ---------- My Appliances, service and store visits ----------
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  issue text not null check (char_length(issue) between 10 and 1000),
  preferred_date date,
  status public.service_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_requests_user_idx on public.service_requests (user_id);
create trigger service_requests_updated_at before update on public.service_requests
  for each row execute function public.set_updated_at();

create table public.store_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  store_id uuid not null references public.stores (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9 ]{10,15}$'),
  visit_at timestamptz not null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
