-- Phase 2: catalog listing view used by category, search and home pages.
-- security_invoker = true so the caller's RLS applies (inactive products stay hidden).

create or replace view public.product_listing
with (security_invoker = true) as
select
  p.id,
  p.slug,
  p.name,
  p.summary,
  p.specs,
  p.material,
  p.warranty_months,
  p.width_cm,
  p.height_cm,
  p.depth_cm,
  p.energy_star_rating,
  p.rating_avg,
  p.rating_count,
  p.is_featured,
  p.is_demo,
  p.is_large_item,
  p.has_360,
  p.created_at,
  b.slug as brand_slug,
  b.name as brand_name,
  c.slug as category_slug,
  c.name as category_name,
  c.department,
  dv.sku as default_sku,
  dv.price_paise,
  dv.mrp_paise,
  agg.min_price_paise,
  agg.total_stock,
  agg.variant_count,
  img.url as image_url,
  img.alt as image_alt
from public.products p
join public.brands b on b.id = p.brand_id
join public.categories c on c.id = p.category_id
join lateral (
  select v.sku, v.price_paise, v.mrp_paise
  from public.product_variants v
  where v.product_id = p.id
  order by v.is_default desc, v.sort_order, v.price_paise
  limit 1
) dv on true
join lateral (
  select min(v.price_paise) as min_price_paise,
         sum(v.stock)::int as total_stock,
         count(*)::int as variant_count
  from public.product_variants v
  where v.product_id = p.id
) agg on true
left join lateral (
  select i.url, i.alt
  from public.product_images i
  where i.product_id = p.id
  order by i.sort_order
  limit 1
) img on true
where p.is_active;

grant select on public.product_listing to anon, authenticated;

-- Order numbers carry the shop's initials.
alter table public.orders alter column order_number set default ('ME-' || nextval('public.order_number_seq')::text);

-- Filtered, sorted, paginated catalog browse in one round trip.
-- p: { category, department, q, brands[], min_price, max_price (paise), min_rating,
--      materials[], specs {key: [values]}, max_width (cm), in_stock, sort, limit, offset }
create or replace function public.browse_products(p jsonb)
returns jsonb
language sql stable
set search_path = ''
as $$
  with params as (
    select
      nullif(p ->> 'category', '') as category,
      nullif(p ->> 'department', '') as department,
      nullif(trim(p ->> 'q'), '') as q,
      coalesce(array(select jsonb_array_elements_text(p -> 'brands')), '{}') as brands,
      coalesce(array(select jsonb_array_elements_text(p -> 'materials')), '{}') as materials,
      (p ->> 'min_price')::bigint as min_price,
      (p ->> 'max_price')::bigint as max_price,
      (p ->> 'min_rating')::numeric as min_rating,
      (p ->> 'max_width')::numeric as max_width,
      coalesce((p ->> 'in_stock')::boolean, false) as in_stock,
      coalesce(p -> 'specs', '{}'::jsonb) as specs,
      coalesce(nullif(p ->> 'sort', ''), 'featured') as sort,
      least(greatest(coalesce((p ->> 'limit')::int, 12), 1), 500) as lim,
      greatest(coalesce((p ->> 'offset')::int, 0), 0) as off
  ),
  hits as (
    select s.id, s.score
    from params, public.search_products(params.q, 50) s
    where params.q is not null
  ),
  filtered as (
    select l.*, h.score
    from public.product_listing l
    cross join params
    left join hits h on h.id = l.id
    where (params.q is null or h.id is not null)
      and (params.category is null or l.category_slug = params.category)
      and (params.department is null or l.department::text = params.department)
      and (cardinality(params.brands) = 0 or l.brand_slug = any (params.brands))
      and (cardinality(params.materials) = 0 or l.material = any (params.materials))
      and (params.min_price is null or l.price_paise >= params.min_price)
      and (params.max_price is null or l.price_paise <= params.max_price)
      and (params.min_rating is null or l.rating_avg >= params.min_rating)
      and (params.max_width is null or l.width_cm <= params.max_width)
      and (not params.in_stock or l.total_stock > 0)
      and not exists (
        select 1 from jsonb_each(params.specs) f(key, vals)
        where jsonb_typeof(f.vals) = 'array' and jsonb_array_length(f.vals) > 0
          and not ((l.specs ->> f.key) = any (array(select jsonb_array_elements_text(f.vals))))
      )
  ),
  ordered as (
    select f.*, row_number() over (
      order by
        case when params.sort = 'price-asc' then f.price_paise end asc nulls last,
        case when params.sort = 'price-desc' then f.price_paise end desc nulls last,
        case when params.sort = 'rating' then f.rating_avg end desc nulls last,
        case when params.sort = 'newest' then f.created_at end desc nulls last,
        case when params.sort = 'relevance' or (params.sort = 'featured' and params.q is not null) then f.score end desc nulls last,
        f.is_featured desc, f.name asc
    ) as ord
    from filtered f, params
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(to_jsonb(o) - 'ord' - 'score' order by o.ord)
      from ordered o, params
      where o.ord > params.off and o.ord <= params.off + params.lim
    ), '[]'::jsonb)
  )
  from params;
$$;

grant execute on function public.browse_products(jsonb) to anon, authenticated;
