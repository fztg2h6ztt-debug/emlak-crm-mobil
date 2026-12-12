-- İlan özellikleri (site / toplu konut ve işyeri seçenekleri).
-- Isıtma çoklu seçimi şema değişikliği istemez: heat metin sütununda virgülle ayrılmış tutulur,
-- eski tek değerli kayıtlar ("Kombi") olduğu gibi geçerlidir.
alter table public.listings add column if not exists features text[] not null default '{}';
alter table public.listings drop constraint if exists listings_features_max;
alter table public.listings add constraint listings_features_max check (cardinality(features) <= 60);
