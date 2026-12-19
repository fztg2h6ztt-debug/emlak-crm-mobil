-- 20261219c'yi geri alır. Dikkat: girilmiş kat sayıları ve ofislerin kendi sözleşme şablonları silinir.
drop table if exists public.contract_templates;
alter table public.listings drop constraint if exists listings_floors_range;
alter table public.listings drop column if exists floors;
