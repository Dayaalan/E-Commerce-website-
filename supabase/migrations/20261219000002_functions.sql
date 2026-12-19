-- Functions and triggers.

-- True when the current user is an admin. SECURITY DEFINER so it can read
-- profiles without recursing through RLS.
create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(left(new.raw_user_meta_data ->> 'full_name', 120), ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep products.rating_avg / rating_count in sync with published reviews.
create or replace function public.refresh_product_rating()
returns trigger language plpgsql security definer
set search_path = ''
as $$
declare
  pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    rating_avg = coalesce((select round(avg(rating)::numeric, 1) from public.reviews r where r.product_id = pid and r.is_published), 0),
    rating_count = (select count(*) from public.reviews r where r.product_id = pid and r.is_published)
  where p.id = pid;
  return null;
end $$;

create trigger reviews_refresh_rating
  after insert or update or delete on public.reviews
  for each row execute function public.refresh_product_rating();

-- Typo-tolerant product search: full-text match first, trigram similarity as fallback.
create or replace function public.search_products(q text, max_results int default 20)
returns table (id uuid, slug text, name text, score real)
language sql stable
set search_path = ''
as $$
  with input as (
    select left(trim(q), 100) as term,
           websearch_to_tsquery('english', public.immutable_unaccent(left(trim(q), 100))) as tsq
  )
  select p.id, p.slug, p.name,
         (ts_rank(p.search_vector, i.tsq) * 2
           + extensions.word_similarity(i.term, p.name)
           + extensions.similarity(i.term, p.search_text) * 0.5)::real as score
  from public.products p, input i
  where p.is_active
    and char_length(i.term) >= 2
    and (
      p.search_vector @@ i.tsq
      or extensions.word_similarity(i.term, p.name) > 0.35
      or extensions.similarity(i.term, p.search_text) > 0.2
    )
  order by score desc, p.name
  limit least(greatest(max_results, 1), 50);
$$;

-- Atomically decrement stock for a set of variants. Raises if any line is short.
-- items: [{"variant_id": uuid, "quantity": int}, ...]. Server (service role) only.
create or replace function public.decrement_stock(items jsonb)
returns void language plpgsql security definer
set search_path = ''
as $$
declare
  line record;
begin
  -- Lock in a stable order to avoid deadlocks between concurrent checkouts.
  for line in
    select (e ->> 'variant_id')::uuid as variant_id, sum((e ->> 'quantity')::int) as quantity
    from jsonb_array_elements(items) e
    group by 1
    order by 1
  loop
    if line.quantity is null or line.quantity < 1 then
      raise exception 'invalid_quantity' using errcode = '22023';
    end if;
    update public.product_variants
      set stock = stock - line.quantity
      where id = line.variant_id and stock >= line.quantity;
    if not found then
      raise exception 'insufficient_stock:%', line.variant_id using errcode = 'P0001';
    end if;
  end loop;
end $$;

-- Return stock (cancellation / failed payment). Server only.
create or replace function public.increment_stock(items jsonb)
returns void language plpgsql security definer
set search_path = ''
as $$
declare
  line record;
begin
  for line in
    select (e ->> 'variant_id')::uuid as variant_id, sum((e ->> 'quantity')::int) as quantity
    from jsonb_array_elements(items) e
    group by 1
    order by 1
  loop
    if line.quantity is null or line.quantity < 1 then
      raise exception 'invalid_quantity' using errcode = '22023';
    end if;
    update public.product_variants set stock = stock + line.quantity where id = line.variant_id;
  end loop;
end $$;

revoke execute on function public.decrement_stock(jsonb) from public, anon, authenticated;
revoke execute on function public.increment_stock(jsonb) from public, anon, authenticated;
grant execute on function public.decrement_stock(jsonb) to service_role;
grant execute on function public.increment_stock(jsonb) to service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.refresh_product_rating() from public, anon, authenticated;
grant execute on function public.search_products(text, int) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
