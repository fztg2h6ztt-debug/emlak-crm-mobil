-- İçerik kaldırma (5651 ve 5846: şikayet ya da hak sahibi bildirimi gelince içeriği yayından kaldırma) ve
-- fotoğraf kovasına boyut ve tür sınırı (KVKK m.12 veri güvenliği). Salih'in onayıyla uygulanır.
-- Geri alma: supabase/geri-al/20261219b_icerik_kaldirma.sql
--
-- 1) admin_takedown_listing: yalnızca app_admins'teki hesap çağırabilir. İlanı ofis ağından çıkarır; istenirse ilanın
--    fotoğraf, 360° fotoğraf ve kapak bağlantılarını kayıttan siler. Her işlem content_takedowns'a yazılır (kim, ne zaman,
--    hangi ilan, neden, kaldırılan dosya yolları). Dosyaların kendisi depolamada kalır; listede yolları olduğu için
--    Supabase > Storage'dan silinebilir. İlanın öteki bilgileri ve ofisin kendi kaydı silinmez.
-- 2) photos kovası: dosya başına en çok 15 MB, yalnızca JPEG, PNG, WebP, HEIC/HEIF. Bugünkü dosyaların hepsi bu türlerde
--    ve en büyüğü 2,3 MB (2026-12-19'da okundu).

create table if not exists public.content_takedowns (
  id bigserial primary key,
  listing_id text not null,
  office_id uuid,
  reason text not null,
  removed_photos text[] not null default '{}',
  removed_from_network boolean not null default true,
  done_by uuid references auth.users (id) on delete set null,
  done_at timestamptz not null default now()
);
alter table public.content_takedowns enable row level security;
revoke all on public.content_takedowns from public, anon, authenticated;

create or replace function public.admin_takedown_listing(p_listing text, p_reason text, p_photos boolean default true)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  l public.listings;
  removed text[] := '{}';
begin
  if auth.uid() is null or not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    raise exception 'yetki yok' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'neden yazılmalı' using errcode = '22023';
  end if;
  select * into l from public.listings where id = p_listing;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if p_photos then
    removed := coalesce(l.photos, '{}') || coalesce(l.panoramas, '{}') || case when coalesce(l.photo, '') <> '' then array[l.photo] else '{}' end;
    update public.listings set network = false, photos = '{}', panoramas = '{}', photo = '' where id = p_listing;
  else
    update public.listings set network = false where id = p_listing;
  end if;
  insert into public.content_takedowns (listing_id, office_id, reason, removed_photos, done_by)
  values (p_listing, l.office_id, trim(p_reason), (select coalesce(array_agg(distinct x), '{}') from unnest(removed) x where x <> ''), auth.uid());
  return jsonb_build_object('found', true, 'title', l.title, 'office_id', l.office_id, 'photos_removed', coalesce(array_length(removed, 1), 0));
end;
$$;
revoke all on function public.admin_takedown_listing(text, text, boolean) from public, anon;
grant execute on function public.admin_takedown_listing(text, text, boolean) to authenticated;

update storage.buckets
set file_size_limit = 15728640,
    allowed_mime_types = array['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
where id = 'photos';
