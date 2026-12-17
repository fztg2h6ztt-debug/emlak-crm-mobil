-- Yönetici ekranı erişim testi. Sırayla: test/stub.sql, schema.sql, migrations/*.sql (tarih sırasıyla), bu dosya.
-- Yalnızca app_admins'teki hesap veri alır; ofis sahibi, inceleme hesabı, girişsiz ziyaretçi hiçbir şey alamaz.
\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not c then raise exception 'FAIL: %', msg; end if; raise notice 'ok: %', msg; end $$;
create or replace function pg_temp.fails(q text, msg text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok: % (%)', msg, sqlerrm; return; end;
  raise exception 'FAIL: % (hata bekleniyordu)', msg;
end $$;

-- Gerçek Supabase'deki auth.users alanları
alter table auth.users add column if not exists created_at timestamptz default now();
alter table auth.users add column if not exists last_sign_in_at timestamptz;
insert into auth.users (id, email, last_sign_in_at) values
  ('44444444-4444-4444-4444-444444444444', 'yonetici@x', now()),
  ('55555555-5555-5555-5555-555555555555', 'inceleme@x', now()),
  ('66666666-6666-6666-6666-666666666666', 'bos@x', null);
update auth.users set last_sign_in_at = now() - interval '1 day' where email in ('a@x', 'b@x', 'c@x');

-- Y (yönetici) kendi ofisini kurar, A ofis kurup ilan ve müşteri ekler, B A'ya katılır, I (inceleme) ayrı ofis kurar.
-- bos@x hiçbir ofise bağlı değil.
set role authenticated;
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select (public.create_office('Yönetici Emlak','Salih')).name;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select (public.create_office('Deniz Emlak','Ali')).name;
insert into public.listings (id,title,deal,price) values ('L1','Moda 3+1','Satılık',100), ('L2','Fikirtepe 2+1','Kiralık',20);
insert into public.clients (id,name) values ('C1','Ayşe');
reset role; select set_config('my.code',(select join_code from public.offices where name='Deniz Emlak'),false); set role authenticated;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select (public.join_office(current_setting('my.code'),'Berk')).name;
select pg_temp.as_user('55555555-5555-5555-5555-555555555555');
select (public.create_office('İnceleme Ofisi','Apple')).name;

-- Yönetici sunucuda eklenir (istemci ekleyemez)
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.fails($q$insert into public.app_admins (user_id) values ('11111111-1111-1111-1111-111111111111')$q$, 'ofis sahibi kendini yönetici yapamaz');
reset role;
insert into public.app_admins (user_id) values ('44444444-4444-4444-4444-444444444444');
set role authenticated;

-- Yönetici olmayanlar: hiçbir şey dönmez
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.ok(public.admin_overview() is null, 'ofis sahibi A için veri yok');
select pg_temp.ok(public.am_i_admin() = false, 'A yönetici değil');
select pg_temp.fails('select * from public.app_admins', 'A yönetici listesini okuyamaz');
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select pg_temp.ok(public.admin_overview() is null, 'danışman B için veri yok');
select pg_temp.as_user('55555555-5555-5555-5555-555555555555');
select pg_temp.ok(public.admin_overview() is null, 'inceleme hesabı için veri yok');
select pg_temp.ok(public.am_i_admin() = false, 'inceleme hesabı yönetici değil');
select pg_temp.as_user('66666666-6666-6666-6666-666666666666');
select pg_temp.ok(public.admin_overview() is null, 'ofissiz hesap için veri yok');
select pg_temp.as_user('');
select pg_temp.ok(public.admin_overview() is null, 'kimliksiz oturum için veri yok');
reset role; set role anon;
select pg_temp.fails('select public.admin_overview()', 'girişsiz ziyaretçi çağıramaz');
select pg_temp.fails('select public.am_i_admin()', 'girişsiz ziyaretçi yönetici sorusunu soramaz');
select pg_temp.fails('select * from public.app_admins', 'girişsiz ziyaretçi yönetici listesini okuyamaz');
reset role;

-- Yönetici: tüm ofisler, sayılar, e-postalar
set role authenticated;
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select pg_temp.ok(public.am_i_admin(), 'Y yönetici');
select set_config('my.o', public.admin_overview()::text, false);
select pg_temp.ok(jsonb_array_length(current_setting('my.o')::jsonb->'offices') = 3, 'yönetici 3 ofisi görür');
select pg_temp.ok((select o->>'name' from jsonb_array_elements(current_setting('my.o')::jsonb->'offices') o limit 1) = 'Yönetici Emlak', 'ofisler kayıt sırasıyla');
select pg_temp.ok((
  select (o->>'members')::int = 2 and (o->>'listings')::int = 2 and (o->>'clients')::int = 1 and o->>'owner_email' = 'a@x'
         and jsonb_array_length(o->'team') = 2 and o->>'last_sign_in' is not null and o->>'last_record' is not null
  from jsonb_array_elements(current_setting('my.o')::jsonb->'offices') o where o->>'name' = 'Deniz Emlak'
), 'Deniz Emlak: 2 kişi, 2 ilan, 1 müşteri, sahibin e-postası, son giriş');
select pg_temp.ok((select (o->>'mine')::boolean from jsonb_array_elements(current_setting('my.o')::jsonb->'offices') o where o->>'name' = 'Yönetici Emlak'), 'kendi ofisi işaretli');
select pg_temp.ok((select jsonb_agg(u->>'email') from jsonb_array_elements(current_setting('my.o')::jsonb->'loose_users') u) = '["c@x", "bos@x"]'::jsonb, 'ofise bağlanmamış hesaplar listelenir');
reset role;

-- Yarım kayıt (içinde kimse olmayan ofis) ve yönetici hesabı silinince yetki kalkar
insert into public.offices (name, created_by) values ('Yarım Ofis', '66666666-6666-6666-6666-666666666666');
set role authenticated;
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select pg_temp.ok((select (o->>'members')::int from jsonb_array_elements(public.admin_overview()->'offices') o where o->>'name' = 'Yarım Ofis') = 0, 'yarım kayıt 0 kişiyle görünür');
reset role;
delete from auth.users where id = '44444444-4444-4444-4444-444444444444';
select pg_temp.ok(not exists (select 1 from public.app_admins), 'hesap silinince yöneticilik de silinir');
