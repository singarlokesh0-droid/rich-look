begin;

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
    raise exception 'Enter a complete delivery address and a valid 6-digit PIN code';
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
  values (v_user_id, trim(p_customer_name), trim(p_customer_email), trim(p_phone), p_address,
    v_subtotal, v_discount, v_shipping, v_subtotal - v_discount + v_shipping, v_coupon.code, p_payment_method)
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
    values (v_order_id, v_product.id, v_product.name, v_quantity, v_product.price, v_size, v_color);
  end loop;
  return v_order_id;
end;
$$;

revoke all on function public.place_order(text, text, text, jsonb, text, jsonb, text) from public, anon;
grant execute on function public.place_order(text, text, text, jsonb, text, jsonb, text) to authenticated;

create or replace function public.restore_stock_on_order_cancel()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_item record;
begin
  if old.status = 'cancelled' and new.status <> 'cancelled' then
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

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and not puballtables) then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
      execute 'alter publication supabase_realtime add table public.orders';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'order_items') then
      execute 'alter publication supabase_realtime add table public.order_items';
    end if;
  end if;
end
$$;

notify pgrst, 'reload schema';
commit;
