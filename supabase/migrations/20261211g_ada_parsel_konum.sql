-- UYGULANDI: 2026-12-11, Salih'in onayıyla canlı veritabanına (emlak-crm).
-- İlana tapu ada/parsel numarası ve harita konumu. Mevcut kayıtlara dokunmaz, hiçbir şey silmez.
-- Ofisler arası portföy ağı (network_listings) sütunları tek tek seçtiği için bu bilgiler diğer ofislere açılmaz.
alter table public.listings
  add column if not exists ada text not null default ''
  constraint listings_ada_len check (char_length(ada) <= 20),
  add column if not exists parsel text not null default ''
  constraint listings_parsel_len check (char_length(parsel) <= 20),
  add column if not exists lat double precision
  constraint listings_lat_range check (lat is null or lat between -90 and 90),
  add column if not exists lng double precision
  constraint listings_lng_range check (lng is null or lng between -180 and 180);

alter table public.listings
  add constraint listings_latlng_pair check ((lat is null) = (lng is null));
