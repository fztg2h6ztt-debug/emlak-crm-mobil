-- 11.12.2026'da onayla canlıya uygulandı (listing_sahibinden_link).
-- İlana sahibinden.com bağlantısı ya da ilan numarası. Mevcut kayıtlara dokunmaz, hiçbir şey silmez.
alter table public.listings
  add column if not exists sahibinden text not null default ''
  constraint listings_sahibinden_len check (char_length(sahibinden) <= 300);
