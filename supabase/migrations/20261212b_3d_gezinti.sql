-- İlanlarda 3D gezinti: 360° fotoğraflar ve sanal tur bağlantısı.
-- 360° fotoğraflar mevcut "photos" deposuna, ilanın fotoğraflarıyla aynı klasöre yüklenir;
-- depolama kuralları değişmez. Salih onayıyla 2026-12-12de canlı veritabanına uygulandı.
alter table public.listings add column if not exists panoramas text[] not null default '{}';
alter table public.listings drop constraint if exists listings_panoramas_max;
alter table public.listings add constraint listings_panoramas_max check (cardinality(panoramas) <= 10);
alter table public.listings add column if not exists tour_url text not null default '';
alter table public.listings drop constraint if exists listings_tour_url_ok;
alter table public.listings add constraint listings_tour_url_ok check (tour_url = '' or (tour_url ~* '^https?://' and length(tour_url) <= 1000));
