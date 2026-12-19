-- 20261219b_icerik_kaldirma.sql'i geri alır. Kaldırma kayıtları (content_takedowns) da silinir; gerekirse önce dışa aktarın.
-- Kaldırılan fotoğraf bağlantıları ilanlara kendiliğinden geri gelmez (kayıtlardaki removed_photos ile elle geri yazılabilir).
drop function if exists public.admin_takedown_listing(text, text, boolean);
drop table if exists public.content_takedowns;
update storage.buckets set file_size_limit = null, allowed_mime_types = null where id = 'photos';
