-- 19.12.2026 güvenlik sıkılaştırması (Salih'in onayıyla: "1ve3 ü yap").
-- Geri alma: supabase/geri-al/20261219d_guvenlik_yonetici_kodu.sql

-- 1) Uygulamanın hiç kullanmadığı tablo yetkileri. API (PostgREST) bunları zaten sunmaz; yine de kaldırılır.
--    Sonradan eklenecek tablolara da verilmesin diye varsayılan yetkilerden çıkarılır.
revoke truncate, trigger, references, maintain on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public revoke truncate, trigger, references, maintain on tables from anon, authenticated;

-- 2) Güvenlik danışmanının uyarısı: işlev arama yolu sabit olsun.
alter function public.touch_updated_at() set search_path = '';

-- 3) Yönetici işlevleri giriş koduna (iki adımlı doğrulama, TOTP) bağlanır.
--    Yönetici giriş kodu kurduysa yönetici verisi yalnızca kodla doğrulanmış oturumda (aal2) gelir.
--    Kod kurulmadan önce davranış değişmez; böylece kurulum sırasında yönetici erişimi kaybolmaz.
create or replace function public.admin_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (select 1 from public.app_admins where user_id = auth.uid())
    and (
      coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
    )
$$;
revoke execute on function public.admin_ok() from public, anon, authenticated;

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    return null;
  end if;
  if not public.admin_ok() then
    raise exception 'Yönetici ekranı için giriş kodu gerekli.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'generated_at', now(),
    'offices', coalesce((
      select jsonb_agg(row_to_json(t) order by t.created_at)
      from (
        select o.id, o.name, o.created_at, o.plan, o.plan_until,
               cu.email as owner_email,
               (o.created_by = auth.uid()) as mine,
               (select count(*) from public.members m where m.office_id = o.id) as members,
               (select count(*) from public.listings l where l.office_id = o.id) as listings,
               (select count(*) from public.clients c where c.office_id = o.id) as clients,
               (select max(u.last_sign_in_at) from public.members m join auth.users u on u.id = m.user_id where m.office_id = o.id) as last_sign_in,
               greatest(
                 (select max(l.updated_at) from public.listings l where l.office_id = o.id),
                 (select max(c.updated_at) from public.clients c where c.office_id = o.id)
               ) as last_record,
               coalesce((
                 select jsonb_agg(jsonb_build_object('name', m.name, 'email', u.email, 'role', m.role) order by m.joined_at)
                 from public.members m join auth.users u on u.id = m.user_id where m.office_id = o.id
               ), '[]'::jsonb) as team
        from public.offices o
        left join auth.users cu on cu.id = o.created_by
      ) t
    ), '[]'::jsonb),
    'loose_users', coalesce((
      select jsonb_agg(jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in', u.last_sign_in_at) order by u.created_at)
      from auth.users u
      where not exists (select 1 from public.members m where m.user_id = u.id)
        and not exists (select 1 from public.offices o where o.created_by = u.id)
    ), '[]'::jsonb)
  );
end $function$;

create or replace function public.admin_takedown_listing(p_listing text, p_reason text, p_photos boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  l public.listings;
  removed text[] := '{}';
begin
  if auth.uid() is null or not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    raise exception 'yetki yok' using errcode = '42501';
  end if;
  if not public.admin_ok() then
    raise exception 'Yönetici ekranı için giriş kodu gerekli.' using errcode = '42501';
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
$function$;
