alter table public.announcements
  add column if not exists announcement_type text not null default 'store_update',
  add column if not exists priority integer not null default 0;

alter table public.announcements
  drop constraint if exists announcements_announcement_type_check,
  drop constraint if exists announcements_priority_check;

alter table public.announcements
  add constraint announcements_announcement_type_check
    check (announcement_type in ('new_collection_arrived', 'new_shirts_available', 'new_tshirt_collection', 'new_jeans_collection', 'flat_20_off', 'festival_offers', 'limited_time_sale', 'store_update')),
  add constraint announcements_priority_check
    check (priority between 0 and 100);

create index if not exists announcements_active_priority_idx
  on public.announcements (active, priority desc, created_at desc);
