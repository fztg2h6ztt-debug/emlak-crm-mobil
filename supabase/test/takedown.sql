-- İçerik kaldırma testi. Sırayla: test/stub.sql, schema.sql, migrations/*.sql (tarih sırasıyla), bu dosya.
-- Yalnızca app_admins'teki hesap kaldırabilir; kaldırma ilanı ağdan çıkarır, fotoğrafları siler ve kayda yazar.
\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not c then raise exception 'FAIL: %', msg; end if; raise notice 'ok: %', msg; end $$;

insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444', 'yonetici@x');
insert into public.app_admins (user_id) values ('44444444-4444-4444-4444-444444444444');

set role authenticated;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select (public.create_office('Deniz Emlak','Ali')).name;
insert into public.listings (id,title,deal,price,photo,photos,panoramas,network)
values ('T1','Moda 3+1','Satılık',100,'https://x/1.jpg',array['https://x/1.jpg','https://x/2.jpg'],array['https://x/p.jpg'],true);

-- Ofis sahibi kaldıramaz
do $$ begin
  begin perform public.admin_takedown_listing('T1','deneme',true); exception when others then raise notice 'ok: ofis sahibi kaldıramaz (%)', sqlerrm; return; end;
  raise exception 'FAIL: ofis sahibi kaldırabildi';
end $$;

-- Yönetici kaldırır
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select pg_temp.ok((public.admin_takedown_listing('T1','19.12.2026 telif bildirimi',true)->>'photos_removed')::int = 4, 'dört bağlantı kaldırıldı (kapak tekrar sayılır)');
select pg_temp.ok((public.admin_takedown_listing('YOK','x',true)->>'found') = 'false', 'olmayan ilan bulunamadı döner');
reset role;
select pg_temp.ok((select network = false and photos = '{}' and panoramas = '{}' and photo = '' from public.listings where id='T1'), 'ilan ağdan çıktı, fotoğrafları silindi');
select pg_temp.ok((select array_length(removed_photos,1) = 3 and reason like '%telif%' from public.content_takedowns where listing_id='T1'), 'kayıtta üç ayrı dosya ve neden var');
select pg_temp.ok((select file_size_limit = 15728640 and 'image/heic' = any(allowed_mime_types) from storage.buckets where id='photos'), 'kova sınırı');

-- Kayıt tablosunu istemci okuyamaz
set role authenticated;
do $$ begin
  begin perform 1 from public.content_takedowns; exception when others then raise notice 'ok: istemci kayıtları okuyamaz (%)', sqlerrm; return; end;
  raise exception 'FAIL: istemci kayıtları okudu';
end $$;
reset role;
