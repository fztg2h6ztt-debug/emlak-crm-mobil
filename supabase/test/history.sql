-- Değişiklik geçmişi testi. Sırayla: test/stub.sql, schema.sql, migrations/*.sql (tarih sırasıyla), bu dosya.
\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not c then raise exception 'FAIL: %', msg; end if; raise notice 'ok: %', msg; end $$;

set role authenticated;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select (public.create_office('Deniz Emlak','Ali')).name;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select (public.create_office('Kara Emlak','Cem')).name;
reset role; select set_config('my.code',(select join_code from public.offices where name='Deniz Emlak'),false); set role authenticated;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select (public.join_office(current_setting('my.code'),'Berk')).name;

-- Ali ilan ve müşteri ekler
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.listings (id,title,deal,price,owner_tel) values ('L1','Moda 3+1','Satılık',100,'0532');
insert into public.clients (id,name) values ('C1','Ayşe');
select pg_temp.ok((select count(*) from public.change_log where op='insert')=2, 'eklemeler kaydedildi');

-- Berk fiyatı ve telefonu değiştirir (uygulama gibi tüm kaydı upsert ederek)
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
insert into public.listings (id,title,deal,price,owner_tel) values ('L1','Moda 3+1','Satılık',120,'0533')
  on conflict (id) do update set title=excluded.title, deal=excluded.deal, price=excluded.price, owner_tel=excluded.owner_tel;
select pg_temp.ok(
  (select changes from public.change_log where op='update' and record_id='L1') = '{"price":{"old":100,"new":120},"owner_tel":{"old":"0532","new":"0533"}}'::jsonb,
  'yalnızca değişen alanlar eski ve yeni değerle');
select pg_temp.ok((select user_id from public.change_log where op='update' and record_id='L1')='22222222-2222-2222-2222-222222222222', 'değiştiren kişi Berk');
select pg_temp.ok((select label from public.change_log where op='update' and record_id='L1')='Moda 3+1', 'kayıt adı saklandı');

-- Aynı içerikle yeniden kaydetme satır eklemez; updated_at değişikliği sayılmaz
update public.listings set title='Moda 3+1' where id='L1';
select pg_temp.ok((select count(*) from public.change_log where op='update')=1, 'değişmeyen kayıt geçmişe yazılmaz');

-- Müşteri notları (jsonb) değişikliği
update public.clients set notes='[{"id":"n1","date":"2026-12-17","kind":"Telefon","text":"Aradı"}]'::jsonb, heat='Sıcak' where id='C1';
select pg_temp.ok((select changes ? 'notes' and changes ? 'heat' from public.change_log where tbl='clients' and op='update'), 'müşteri alanları');

-- Uygulama geçmişe yazamaz, değiştiremez, silemez
do $$ begin
  begin insert into public.change_log (office_id,tbl,record_id,op) values (public.my_office_id(),'listings','X','insert'); raise exception 'FAIL: insert'; exception when insufficient_privilege then raise notice 'ok: yazamaz'; end;
  begin update public.change_log set label='x'; raise exception 'FAIL: update'; exception when insufficient_privilege then raise notice 'ok: değiştiremez'; end;
  begin delete from public.change_log; raise exception 'FAIL: delete'; exception when insufficient_privilege then raise notice 'ok: silemez'; end;
end $$;

-- Silme: son hal saklanır
delete from public.listings where id='L1';
select pg_temp.ok((select changes->>'price' from public.change_log where op='delete' and record_id='L1')='120', 'silinen kaydın son hali');

-- Başka ofis göremez
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select pg_temp.ok((select count(*) from public.change_log)=0, 'Cem diğer ofisin geçmişini görmez');
insert into public.clients (id,name) values ('C9','Cem müşterisi');
select pg_temp.ok((select count(*) from public.change_log)=1, 'Cem kendi geçmişini görür');

-- Ali her şeyi görür (Berk'inkiler dahil)
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((select count(*) from public.change_log)=5, 'Ali ofisin tüm geçmişini görür');

-- Tek kişilik ofisi silen hesap: geçmiş de gider, hata çıkmaz
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select public.delete_account();
reset role;
select pg_temp.ok((select count(*) from public.change_log where tbl='clients' and record_id='C9')=0, 'silinen ofisin geçmişi kalmaz');
select pg_temp.ok((select count(*) from public.change_log)=5, 'diğer ofisin geçmişi durur');
\echo 'history.sql: tamam'
