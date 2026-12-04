begin;

alter table public.profiles add column if not exists phone text;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass and conname = 'profiles_phone_e164_check'
  ) then
    alter table public.profiles
      add constraint profiles_phone_e164_check
      check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$');
  end if;
end;
$$;
create unique index if not exists profiles_phone_unique_idx
  on public.profiles (phone) where phone is not null;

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

revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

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

alter table public.addresses add column if not exists line2 text not null default '';
alter table public.addresses add column if not exists state text not null default '';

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

notify pgrst, 'reload schema';
commit;
