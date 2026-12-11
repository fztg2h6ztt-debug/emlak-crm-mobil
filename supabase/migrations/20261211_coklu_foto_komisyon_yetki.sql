-- Emlak CRM: ilana birden çok fotoğraf, satış/kira kapanışı ve komisyon, yetki belgesi bitiş tarihi.
-- Yalnızca listings tablosuna sütun ekler; mevcut kayıtlar ve erişim kuralları değişmez.

-- 1) Birden çok fotoğraf. İlk fotoğraf kapak; eski sürümler okumaya devam etsin diye "photo" sütunu kapak olarak kalır.
alter table public.listings add column if not exists photos text[] not null default '{}';
alter table public.listings drop constraint if exists listings_photos_max;
alter table public.listings add constraint listings_photos_max check (cardinality(photos) <= 15);
update public.listings set photos = array[photo] where photo <> '' and cardinality(photos) = 0;

-- 2) Satış ya da kira kapanışı ve komisyon.
alter table public.listings add column if not exists closed_at        date;
alter table public.listings add column if not exists closed_price     bigint check (closed_price >= 0);
-- Alıcı ya da kiracı müşteri. Yabancı anahtar yok: telefon önce ilanı, sonra müşteriyi gönderdiği için yeni müşteri henüz sunucuda olmayabilir.
alter table public.listings add column if not exists buyer_id         text;
alter table public.listings add column if not exists commission       bigint check (commission >= 0);
alter table public.listings add column if not exists commission_paid  boolean not null default false;

-- 3) Yetki belgesinin bitiş tarihi.
alter table public.listings add column if not exists auth_until date;

-- Şemada olup canlıda eksik kalan kural: ofis üyeleri kendi ofis klasöründeki fotoğrafları listeleyebilir
-- (hesap silinirken fotoğrafların temizlenmesi için gerekli).
drop policy if exists photos_list on storage.objects;
create policy photos_list on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = public.my_office_id()::text);
