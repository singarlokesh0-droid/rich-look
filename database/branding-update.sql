-- Rebrand existing catalogue and store settings without changing URLs or commerce data.
update public.products
set brand = 'RICH LOOK MEN''S COLLECTION'
where brand is null or btrim(brand) = '' or brand = 'RICH LOOK';

update public.store_settings
set store_name = 'RICH LOOK MEN''S COLLECTION'
where store_name is null or btrim(store_name) = '' or store_name = 'RICH LOOK';
