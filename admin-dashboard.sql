begin;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'));
create index if not exists orders_created_at_idx on public.orders (created_at desc);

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

insert into public.store_settings (id) values (true)
on conflict (id) do nothing;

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

alter table public.store_settings enable row level security;
revoke all on public.store_settings from public, anon, authenticated;
grant select on public.store_settings to anon, authenticated;
grant update on public.store_settings to authenticated;
drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings" on public.store_settings
  for select to anon, authenticated using (true);
drop policy if exists "Admins update store settings" on public.store_settings;
create policy "Admins update store settings" on public.store_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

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
alter table public.inventory_adjustments enable row level security;
revoke all on public.inventory_adjustments from public, anon, authenticated;
grant select on public.inventory_adjustments to authenticated;
drop policy if exists "Admins view inventory adjustments" on public.inventory_adjustments;
create policy "Admins view inventory adjustments" on public.inventory_adjustments
  for select to authenticated using (public.is_admin());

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

drop function if exists public.get_admin_analytics();
create function public.get_admin_analytics()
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

commit;
