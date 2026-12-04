create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text constraint profiles_phone_e164_check check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_phone_unique_idx on public.profiles (phone) where phone is not null;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_full_name text := trim(coalesce(new.raw_user_meta_data->>'full_name', ''));
  v_phone text := trim(coalesce(new.raw_user_meta_data->>'phone', ''));
begin
  if length(v_full_name) not between 1 and 100 then raise exception 'A valid customer name is required'; end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'A valid mobile number with country code is required'; end if;
  insert into public.profiles (id, full_name, phone) values (new.id, v_full_name, v_phone);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.update_my_profile(p_full_name text, p_phone text)
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Sign in is required to update your profile'; end if;
  if length(trim(coalesce(p_full_name, ''))) not between 1 and 100 then
    raise exception 'Enter your name using 1 to 100 characters';
  end if;
  if trim(coalesce(p_phone, '')) !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Enter a mobile number with country code, such as +919876543210';
  end if;
  update public.profiles
  set full_name = trim(p_full_name), phone = trim(p_phone)
  where id = v_user_id;
  if not found then raise exception 'Customer profile not found'; end if;
exception
  when unique_violation then raise exception 'This mobile number is already used by another account';
end;
$$;
revoke all on function public.update_my_profile(text, text) from public, anon;
grant execute on function public.update_my_profile(text, text) to authenticated;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  name text not null,
  description text not null default '',
  category text not null,
  brand text not null default 'RICH LOOK',
  price numeric(12,2) not null check (price > 0),
  original_price numeric(12,2) not null check (original_price >= price),
  images text[] not null default '{}',
  sizes text[] not null default '{}',
  colors text[] not null default '{}',
  stock integer not null default 0 check (stock >= 0),
  sku text not null unique,
  is_new boolean not null default false,
  is_best_seller boolean not null default false,
  is_featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_active_category_idx on public.products (active, category);
create index if not exists products_created_at_idx on public.products (created_at desc);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (length(message) between 1 and 240),
  announcement_type text not null default 'store_update'
    check (announcement_type in ('new_collection_arrived', 'new_shirts_available', 'new_tshirt_collection', 'new_jeans_collection', 'flat_20_off', 'festival_offers', 'limited_time_sale', 'store_update')),
  priority integer not null default 0 check (priority between 0 and 100),
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index if not exists announcements_active_priority_idx on public.announcements (active, priority desc, created_at desc);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  customer_name text not null,
  customer_email text not null,
  phone text not null,
  address jsonb not null,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  shipping numeric(12,2) not null default 0 check (shipping >= 0),
  total numeric(12,2) not null check (total >= 0),
  coupon_code text,
  payment_method text not null check (payment_method in ('cod')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  stock_restored boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  size text not null default '',
  color text not null default ''
);

create table if not exists public.store_settings (
  id boolean primary key default true check (id),
  store_name text not null default 'RICH LOOK' check (length(trim(store_name)) between 1 and 100),
  contact_email text not null default '' check (length(contact_email) <= 254),
  contact_phone text not null default '' check (length(contact_phone) <= 40),
  contact_address text not null default '' check (length(contact_address) <= 500),
  store_logo_url text,
  currency text not null default 'INR' check (currency = 'INR'),
  announcement_bar_enabled boolean not null default true
);
insert into public.store_settings (id) values (true) on conflict (id) do nothing;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and not puballtables)
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'store_settings'
     ) then
    alter publication supabase_realtime add table public.store_settings;
  end if;
end;
$$;

create table if not exists public.inventory_adjustments (
  id bigint generated always as identity primary key,
  product_id text references public.products(id) on delete set null,
  product_name text not null,
  quantity_before integer not null,
  quantity_after integer not null,
  quantity_change integer not null,
  reason text not null,
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists inventory_adjustments_created_at_idx
  on public.inventory_adjustments (created_at desc);

create or replace function public.restore_stock_on_order_cancel()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_item record;
begin
  if old.stock_restored and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be reopened';
  end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' and not old.stock_restored then
    for v_item in
      select product_id, quantity from public.order_items
      where order_id = new.id and product_id is not null
      order by product_id
    loop
      update public.products set stock = stock + v_item.quantity, updated_at = now() where id = v_item.product_id;
    end loop;
    new.stock_restored := true;
  end if;
  return new;
end;
$$;
create trigger restore_cancelled_order_stock before update of status on public.orders
for each row execute function public.restore_stock_on_order_cancel();

create or replace function public.cancel_customer_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_status text;
begin
  if v_user_id is null then raise exception 'Sign in is required to cancel an order'; end if;
  select status into v_status
  from public.orders
  where id = p_order_id and user_id = v_user_id
  for update;
  if not found then raise exception 'Order not found'; end if;
  if v_status not in ('pending', 'confirmed') then
    raise exception 'This order can no longer be cancelled online';
  end if;
  update public.orders set status = 'cancelled' where id = p_order_id;
end;
$$;
revoke all on function public.cancel_customer_order(uuid) from public, anon;
grant execute on function public.cancel_customer_order(uuid) to authenticated;

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(trim(code)) and code ~ '^[A-Z0-9_-]+$'),
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer check (usage_limit is null or usage_limit >= 0),
  used_count integer not null default 0 check (used_count >= 0),
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table if not exists public.wishlists (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text not null,
  phone text not null,
  line1 text not null,
  line2 text not null default '',
  city text not null,
  state text not null default '',
  postal_code text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  email text primary key check (length(email) <= 254),
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 100),
  email text not null check (length(email) <= 254),
  message text not null check (length(message) between 1 and 3000),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.record_inventory_adjustment()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_reason text;
begin
  v_reason := nullif(current_setting('app.stock_adjustment_reason', true), '');
  if v_reason is null then
    v_reason := case when public.is_admin() then 'Admin stock update' else 'Order stock change' end;
  end if;
  insert into public.inventory_adjustments (
    product_id, product_name, quantity_before, quantity_after, quantity_change, reason, changed_by
  ) values (
    new.id, new.name, old.stock, new.stock, new.stock - old.stock, v_reason, auth.uid()
  );
  return new;
end;
$$;
revoke all on function public.record_inventory_adjustment() from public, anon, authenticated;
drop trigger if exists record_inventory_adjustment on public.products;
create trigger record_inventory_adjustment
  after update of stock on public.products
  for each row when (old.stock is distinct from new.stock)
  execute function public.record_inventory_adjustment();

create or replace function public.admin_adjust_stock(p_product_id text, p_stock integer, p_reason text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_stock is null or p_stock < 0 then raise exception 'Stock must be a whole number of 0 or more'; end if;
  if length(trim(coalesce(p_reason, ''))) not between 1 and 160 then
    raise exception 'Enter a stock adjustment reason between 1 and 160 characters';
  end if;
  perform set_config('app.stock_adjustment_reason', trim(p_reason), true);
  update public.products set stock = p_stock, updated_at = now() where id = p_product_id;
  if not found then raise exception 'Product not found'; end if;
end;
$$;
revoke all on function public.admin_adjust_stock(text, integer, text) from public, anon;
grant execute on function public.admin_adjust_stock(text, integer, text) to authenticated;

drop function if exists public.place_order(text, text, jsonb, text, jsonb, text);
create or replace function public.place_order(
  p_customer_name text,
  p_customer_email text,
  p_phone text,
  p_address jsonb,
  p_payment_method text,
  p_items jsonb,
  p_coupon_code text default null
)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_item jsonb;
  v_stock_line record;
  v_product public.products%rowtype;
  v_quantity integer;
  v_requested_quantity integer;
  v_requested_products integer;
  v_locked_products integer := 0;
  v_size text;
  v_color text;
  v_subtotal numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_shipping numeric(12,2) := 0;
  v_coupon public.coupons%rowtype;
begin
  if v_user_id is null then raise exception 'Sign in is required to place an order'; end if;
  if p_payment_method is distinct from 'cod' then raise exception 'Only cash on delivery is currently available'; end if;
  if length(trim(coalesce(p_customer_name, ''))) not between 1 and 100
    or length(trim(coalesce(p_phone, ''))) not between 8 and 24
    or trim(p_phone) !~ '^[0-9+() -]{8,24}$' then
    raise exception 'Valid customer name and phone number are required';
  end if;
  if length(trim(coalesce(p_customer_email, ''))) not between 3 and 254
    or trim(p_customer_email) !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid email address is required';
  end if;
  if jsonb_typeof(p_address) is distinct from 'object'
    or jsonb_typeof(p_address->'line1') is distinct from 'string'
    or length(trim(coalesce(p_address->>'line1', ''))) not between 1 and 300
    or (p_address ? 'line2' and jsonb_typeof(p_address->'line2') is distinct from 'string')
    or length(coalesce(p_address->>'line2', '')) > 300
    or jsonb_typeof(p_address->'city') is distinct from 'string'
    or length(trim(coalesce(p_address->>'city', ''))) not between 1 and 100
    or jsonb_typeof(p_address->'state') is distinct from 'string'
    or length(trim(coalesce(p_address->>'state', ''))) not between 1 and 100
    or jsonb_typeof(p_address->'postal_code') is distinct from 'string'
    or trim(coalesce(p_address->>'postal_code', '')) !~ '^[0-9]{6}$' then
    raise exception 'A valid delivery address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'The order items must be a JSON array';
  end if;
  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'The order must contain between 1 and 50 items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) is distinct from 'object'
      or jsonb_typeof(v_item->'product_id') is distinct from 'string'
      or length(trim(coalesce(v_item->>'product_id', ''))) = 0 then
      raise exception 'A valid product is required for every item';
    end if;
    if coalesce(v_item->>'quantity', '') !~ '^[1-9][0-9]{0,1}$' then
      raise exception 'Each item quantity must be a whole number between 1 and 99';
    end if;
    if (v_item ? 'size' and jsonb_typeof(v_item->'size') is distinct from 'string')
      or (v_item ? 'color' and jsonb_typeof(v_item->'color') is distinct from 'string') then
      raise exception 'Item size and colour must be text';
    end if;
    if length(coalesce(v_item->>'size', '')) > 80 or length(coalesce(v_item->>'color', '')) > 80 then
      raise exception 'Item size and colour are too long';
    end if;
  end loop;

  select count(distinct value->>'product_id') into v_requested_products
  from jsonb_array_elements(p_items);
  for v_product in
    select product.* from public.products as product
    where product.id in (select value->>'product_id' from jsonb_array_elements(p_items))
    order by product.id
    for update
  loop
    v_locked_products := v_locked_products + 1;
    if not v_product.active then raise exception 'A selected product is no longer available'; end if;
    select coalesce(sum((item.value->>'quantity')::integer), 0)::integer into v_requested_quantity
    from jsonb_array_elements(p_items) as item(value)
    where item.value->>'product_id' = v_product.id;
    if v_product.stock < v_requested_quantity then raise exception 'Insufficient stock for %', v_product.name; end if;
  end loop;
  if v_locked_products <> v_requested_products then
    raise exception 'A selected product is no longer available';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item->>'quantity')::integer;
    select * into v_product from public.products where id = v_item->>'product_id';
    if not found then raise exception 'A selected product is no longer available'; end if;
    v_size := coalesce(nullif(trim(v_item->>'size'), ''), 'One size');
    v_color := coalesce(nullif(trim(v_item->>'color'), ''), 'Default');
    if cardinality(v_product.sizes) > 0 and not (v_size = any(v_product.sizes)) then raise exception 'Selected size is unavailable'; end if;
    if cardinality(v_product.colors) > 0 and not (v_color = any(v_product.colors)) then raise exception 'Selected colour is unavailable'; end if;
    v_subtotal := v_subtotal + (v_product.price * v_quantity);
  end loop;

  if nullif(trim(p_coupon_code), '') is not null then
    select * into v_coupon from public.coupons
      where upper(code) = upper(trim(p_coupon_code)) and active
        and (starts_at is null or starts_at <= now())
        and (ends_at is null or ends_at >= now())
        and (usage_limit is null or used_count < usage_limit)
      for update;
    if not found then raise exception 'This coupon is invalid or expired'; end if;
    if v_coupon.discount_type = 'percentage' then
      v_discount := least(v_subtotal, round(v_subtotal * v_coupon.discount_value / 100, 2));
    else
      v_discount := least(v_subtotal, v_coupon.discount_value);
    end if;
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;
  if v_subtotal - v_discount < 2999 then v_shipping := 99; end if;

  insert into public.orders (user_id, customer_name, customer_email, phone, address, subtotal, discount, shipping, total, coupon_code, payment_method)
  values (v_user_id, trim(p_customer_name), trim(p_customer_email),
    trim(p_phone), p_address, v_subtotal, v_discount, v_shipping, v_subtotal - v_discount + v_shipping, v_coupon.code, p_payment_method)
  returning id into v_order_id;

  for v_stock_line in
    select item.value->>'product_id' as product_id, sum((item.value->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as item(value)
    group by item.value->>'product_id'
    order by item.value->>'product_id'
  loop
    update public.products set stock = stock - v_stock_line.quantity, updated_at = now()
    where id = v_stock_line.product_id;
  end loop;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item->>'quantity')::integer;
    select * into v_product from public.products where id = v_item->>'product_id';
    v_size := coalesce(nullif(trim(v_item->>'size'), ''), 'One size');
    v_color := coalesce(nullif(trim(v_item->>'color'), ''), 'Default');
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, size, color)
    values (v_order_id, v_product.id, v_product.name, v_quantity, v_product.price,
      v_size, v_color);
  end loop;
  return v_order_id;
end;
$$;
revoke all on function public.place_order(text, text, text, jsonb, text, jsonb, text) from public, anon;
grant execute on function public.place_order(text, text, text, jsonb, text, jsonb, text) to authenticated;

create or replace function public.check_coupon(p_code text, p_subtotal numeric)
returns table (code text, discount numeric)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_coupon public.coupons%rowtype;
begin
  if p_subtotal is null or p_subtotal < 0 then raise exception 'A valid subtotal is required'; end if;
  select * into v_coupon from public.coupons
    where upper(coupons.code) = upper(trim(p_code)) and active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
      and (usage_limit is null or used_count < usage_limit);
  if not found then raise exception 'This coupon is invalid or expired'; end if;
  code := v_coupon.code;
  discount := least(p_subtotal, case when v_coupon.discount_type = 'percentage'
    then round(p_subtotal * v_coupon.discount_value / 100, 2)
    else v_coupon.discount_value end);
  return next;
end;
$$;
revoke all on function public.check_coupon(text, numeric) from public, anon;
grant execute on function public.check_coupon(text, numeric) to authenticated;

create or replace function public.get_admin_analytics()
returns table (
  total_sales numeric,
  total_orders bigint,
  low_stock_products bigint,
  total_products bigint,
  total_customers bigint,
  out_of_stock_products bigint
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return query
    select
      coalesce((select sum(o.total) from public.orders o where o.status <> 'cancelled'), 0)::numeric,
      (select count(*) from public.orders)::bigint,
      (select count(*) from public.products p where p.active and p.stock between 1 and 7)::bigint,
      (select count(*) from public.products)::bigint,
      (select count(*) from public.profiles p where p.role = 'customer')::bigint,
      (select count(*) from public.products p where p.active and p.stock = 0)::bigint;
end;
$$;
revoke all on function public.get_admin_analytics() from public, anon;
grant execute on function public.get_admin_analytics() to authenticated;

create or replace function public.get_admin_sales_analytics(p_period text default 'daily')
returns table (period_start date, total_sales numeric, order_count bigint)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_unit text;
  v_start timestamptz;
  v_end timestamptz;
  v_step interval;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  case lower(coalesce(p_period, 'daily'))
    when 'daily' then v_unit := 'day'; v_step := interval '1 day';
    when 'weekly' then v_unit := 'week'; v_step := interval '1 week';
    when 'monthly' then v_unit := 'month'; v_step := interval '1 month';
    else raise exception 'Period must be daily, weekly, or monthly';
  end case;
  v_end := date_trunc(v_unit, now());
  v_start := case v_unit
    when 'day' then v_end - interval '29 days'
    when 'week' then v_end - interval '11 weeks'
    else v_end - interval '11 months'
  end;
  return query
    select buckets.period_start::date,
      coalesce(sum(o.total), 0)::numeric,
      count(o.id)::bigint
    from generate_series(v_start, v_end, v_step) as buckets(period_start)
    left join public.orders o
      on date_trunc(v_unit, o.created_at) = buckets.period_start
      and o.status <> 'cancelled'
    group by buckets.period_start
    order by buckets.period_start;
end;
$$;
revoke all on function public.get_admin_sales_analytics(text) from public, anon;
grant execute on function public.get_admin_sales_analytics(text) to authenticated;

create or replace function public.get_admin_best_sellers(p_limit integer default 5)
returns table (product_name text, units_sold bigint)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return query
    select oi.product_name, sum(oi.quantity)::bigint
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where o.status <> 'cancelled'
    group by oi.product_name
    order by sum(oi.quantity) desc
    limit greatest(1, least(coalesce(p_limit, 5), 50));
end;
$$;
revoke all on function public.get_admin_best_sellers(integer) from public, anon;
grant execute on function public.get_admin_best_sellers(integer) to authenticated;

create or replace function public.get_admin_customers(p_limit integer default 100, p_offset integer default 0)
returns table (
  user_id uuid,
  full_name text,
  email text,
  phone text,
  created_at timestamptz,
  order_count bigint,
  total_spend numeric,
  last_order_at timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return query
    select p.id, p.full_name, coalesce(u.email, ''), coalesce(latest.phone, ''),
      p.created_at, summary.order_count, summary.total_spend, summary.last_order_at
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join lateral (
      select o.phone from public.orders o
      where o.user_id = p.id
      order by o.created_at desc limit 1
    ) latest on true
    left join lateral (
      select count(*)::bigint as order_count,
        coalesce(sum(o.total) filter (where o.status <> 'cancelled'), 0)::numeric as total_spend,
        max(o.created_at) as last_order_at
      from public.orders o where o.user_id = p.id
    ) summary on true
    where p.role = 'customer'
    order by coalesce(summary.last_order_at, p.created_at) desc
    limit greatest(1, least(coalesce(p_limit, 100), 500))
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
revoke all on function public.get_admin_customers(integer, integer) from public, anon;
grant execute on function public.get_admin_customers(integer, integer) to authenticated;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.announcements enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.coupons enable row level security;
alter table public.wishlists enable row level security;
alter table public.addresses enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.contact_messages enable row level security;
alter table public.inventory_adjustments enable row level security;
alter table public.store_settings enable row level security;

grant select on public.categories, public.products, public.announcements to anon, authenticated;
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.categories, public.products, public.announcements,
  public.orders, public.order_items, public.coupons, public.wishlists, public.addresses,
  public.newsletter_subscribers, public.contact_messages to authenticated;
grant select on public.store_settings to anon, authenticated;
grant update on public.store_settings to authenticated;
grant select on public.inventory_adjustments to authenticated;
grant insert on public.newsletter_subscribers, public.contact_messages to anon;

create policy "Profiles are visible to their owner or admins" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "Public can read categories" on public.categories for select to anon, authenticated using (true);
create policy "Admins manage categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can read active products" on public.products for select to anon, authenticated using (active or public.is_admin());
create policy "Admins manage products" on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can read current announcements" on public.announcements for select to anon, authenticated using (
  active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now())
  or public.is_admin()
);
create policy "Admins manage announcements" on public.announcements for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Customers and admins read orders" on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "Admins update orders" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Customers and admins read order items" on public.order_items for select to authenticated using (
  public.is_admin() or exists (select 1 from public.orders where orders.id = order_items.order_id and orders.user_id = auth.uid())
);
create policy "Admins manage order items" on public.order_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage coupons" on public.coupons for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Customers manage own wishlist" on public.wishlists for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Customers manage own addresses" on public.addresses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Anyone can subscribe to newsletter" on public.newsletter_subscribers for insert to anon, authenticated with check (length(email) <= 254);
create policy "Admins read newsletter subscribers" on public.newsletter_subscribers for select to authenticated using (public.is_admin());
create policy "Anyone can submit a contact message" on public.contact_messages for insert to anon, authenticated with check (true);
create policy "Admins read contact messages" on public.contact_messages for select to authenticated using (public.is_admin());
create policy "Public can read store settings" on public.store_settings for select to anon, authenticated using (true);
create policy "Admins update store settings" on public.store_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins view inventory adjustments" on public.inventory_adjustments for select to authenticated using (public.is_admin());

insert into public.categories (name, slug) values
  ('Shirts', 'shirts'), ('T-Shirts', 't-shirts'), ('Jeans', 'jeans'), ('Trousers', 'trousers'),
  ('Casual Wear', 'casual-wear'), ('Formal Wear', 'formal-wear'), ('Oversized T-Shirts', 'oversized-t-shirts'),
  ('Hoodies', 'hoodies'), ('Jackets', 'jackets'), ('Track Pants', 'track-pants'), ('Shorts', 'shorts'),
  ('Accessories', 'accessories'), ('Other Fashion Accessories', 'other-fashion-accessories'), ('Caps', 'caps'), ('Sunglasses', 'sunglasses'), ('Goggles / Sunglasses', 'goggles-sunglasses'), ('Perfumes', 'perfumes'),
  ('Belts', 'belts'), ('Wallets', 'wallets'), ('Watches', 'watches')
on conflict (slug) do nothing;

insert into public.products (id, slug, name, category, brand, price, original_price, description, images, sizes, colors, stock, sku, is_new, is_best_seller, is_featured)
values
('p1','the-signature-oxford','The Signature Oxford','Shirts','RICH LOOK',2499,3299,'An easy, polished essential cut from breathable cotton with a considered, relaxed fit.',array['https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Ivory','Sky'],18,'RL-SH-001',true,true,true),
('p2','everyday-weight-tee','Everyday Weight Tee','T-Shirts','RICH LOOK',1199,1599,'A substantial cotton jersey tee, designed for the everyday uniform.',array['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['White','Black'],32,'RL-TS-002',true,false,true),
('p3','straight-leg-denim','Straight Leg Denim','Jeans','RICH LOOK',2899,3899,'Modern straight-leg denim in a versatile, softly washed indigo.',array['https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=85'],array['30','32','34','36'],array['Indigo'],12,'RL-DN-003',false,true,true),
('p4','relaxed-linen-shirt','Relaxed Linen Shirt','Shirts','RICH LOOK',2199,2899,'Lightweight linen blend with a relaxed profile for warmer days.',array['https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Sand','White'],8,'RL-SH-004',true,false,false),
('p5','city-weekender-jacket','City Weekender Jacket','Jackets','RICH LOOK',4299,5499,'A clean-lined layer with practical details and a refined matte finish.',array['https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85'],array['M','L','XL'],array['Olive','Black'],6,'RL-JK-005',false,false,true),
('p6','everyday-leather-belt','Everyday Leather Belt','Belts','RICH LOOK',1499,1999,'A timeless leather belt finished with a brushed metal buckle.',array['https://images.unsplash.com/photo-1664286074176-5206ee5dc878?auto=format&fit=crop&w=900&q=85'],array['32','34','36','38'],array['Tan','Black'],20,'RL-AC-006',false,true,true),
('p7','relaxed-utility-trouser','Relaxed Utility Trouser','Trousers','RICH LOOK',2699,3499,'A relaxed, versatile trouser with a clean drape and everyday utility.',array['https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85'],array['30','32','34','36'],array['Stone','Black'],16,'RL-TR-007',true,false,false),
('p8','classic-frame-sunglasses','Classic Frame Sunglasses','Goggles / Sunglasses','RICH LOOK',1899,2499,'An understated acetate frame with UV-protective lenses.',array['https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85'],array['One size'],array['Tortoise','Black'],14,'RL-AC-008',true,false,true),
('p9','tailored-poplin-shirt','Tailored Poplin Shirt','Formal Wear','RICH LOOK',2799,3499,'Crisp cotton poplin and a clean, tailored profile for sharper days.',array['https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['White','Blue'],14,'RL-FW-009',true,false,true),
('p10','weekend-overshirt','Weekend Overshirt','Casual Wear','RICH LOOK',3199,3999,'A relaxed cotton layer with an easy shape and considered utility details.',array['https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Sand','Olive'],11,'RL-CW-010',false,true,true),
('p11','relaxed-oversized-tee','Relaxed Oversized Tee','Oversized T-Shirts','RICH LOOK',1499,1899,'A roomy, heavyweight cotton tee with a dropped shoulder and soft finish.',array['https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Black','Ecru'],22,'RL-OT-011',true,false,true),
('p12','essential-fleece-hoodie','Essential Fleece Hoodie','Hoodies','RICH LOOK',3299,4199,'Soft brushed fleece, a structured hood, and a relaxed everyday fit.',array['https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Charcoal','Cream'],17,'RL-HD-012',true,false,true),
('p13','drawstring-cotton-shorts','Drawstring Cotton Shorts','Shorts','RICH LOOK',1799,2299,'Breathable cotton shorts with an adjustable waist and clean finish.',array['https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Stone','Navy'],15,'RL-SH-013',false,false,false),
('p14','everyday-track-pant','Everyday Track Pant','Track Pants','RICH LOOK',2499,3199,'A tapered track pant in soft, flexible cotton for off-duty comfort.',array['https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85'],array['S','M','L','XL'],array['Black','Heather Grey'],19,'RL-TP-014',true,false,false),
('p15','classic-cotton-cap','Classic Cotton Cap','Caps','RICH LOOK',999,1299,'An understated cotton twill cap with an adjustable back strap.',array['https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=85'],array['One size'],array['Black','Khaki'],28,'RL-CP-015',true,false,true),
('p16','no-01-eau-de-parfum','No. 01 Eau de Parfum','Perfumes','RICH LOOK',2499,2999,'A modern, warm fragrance with a balanced, quietly distinctive finish.',array['https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=85'],array['50 ml'],array['Clear'],9,'RL-PF-016',true,false,false),
('p17','slim-leather-wallet','Slim Leather Wallet','Wallets','RICH LOOK',1699,2199,'A compact leather wallet with a clean profile and considered storage.',array['https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85'],array['One size'],array['Black','Brown'],13,'RL-WL-017',false,true,false),
('p18','minimal-steel-watch','Minimal Steel Watch','Watches','RICH LOOK',4999,6499,'A clean dial, polished steel case, and a versatile everyday profile.',array['https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=85'],array['One size'],array['Silver'],7,'RL-WT-018',false,true,true)
on conflict (id) do nothing;

update public.products
set category = 'Belts',
    images = array['https://images.unsplash.com/photo-1664286074176-5206ee5dc878?auto=format&fit=crop&w=900&q=85']
where slug = 'everyday-leather-belt'
  and category = 'Accessories'
  and images = array['https://images.unsplash.com/photo-1624222247344-550fb8b2e8c5?auto=format&fit=crop&w=900&q=85'];

update public.products
set category = 'Goggles / Sunglasses'
where slug = 'classic-frame-sunglasses'
  and category = 'Accessories';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 10485760, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

create policy "Public can view product images" on storage.objects for select using (bucket_id = 'product-images');
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
create policy "Admins update product images" on storage.objects for update to authenticated using (bucket_id = 'product-images' and public.is_admin()) with check (bucket_id = 'product-images' and public.is_admin());
create policy "Admins delete product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and not puballtables) then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'announcements') then
      execute 'alter publication supabase_realtime add table public.announcements';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
      execute 'alter publication supabase_realtime add table public.orders';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'order_items') then
      execute 'alter publication supabase_realtime add table public.order_items';
    end if;
  end if;
end
$$;

-- After creating your first account, promote it from the Supabase SQL editor:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'owner@example.com');
