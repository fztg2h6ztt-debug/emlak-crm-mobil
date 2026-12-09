\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not c then raise exception 'FAIL: %', msg; end if; raise notice 'ok: %', msg; end $$;

set role authenticated;
-- A ofis kurar, B katılır, C ayrı ofis kurar
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select (public.create_office('Deniz Emlak','Ali')).name;
select pg_temp.ok((select count(*) from public.offices)=1, 'A ofisini görür');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select (public.create_office('Kara Emlak','Cem')).name;
select pg_temp.ok((select count(*) from public.offices)=1, 'C yalnızca kendi ofisini görür');
reset role; select set_config('my.code',(select join_code from public.offices where name='Deniz Emlak'),false); set role authenticated;
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select (public.join_office(lower(current_setting('my.code')),'Berk')).name;
select pg_temp.ok((select count(*) from public.members)=2, 'B katıldı, ofiste 2 üye');

-- A kayıt ekler (office_id varsayılandan gelir)
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.listings (id,title,deal,price,district) values ('L1','Moda 3+1','Satılık',100,'Kadıköy');
insert into public.clients (id,name) values ('C1','Ayşe');
insert into public.appts (id,date,time,client_id,listing_id) values ('A1','2026-12-09','10:30','C1','L1');
insert into public.tasks (id,text,due) values ('T1','Fotoğraf çek',null);
insert into public.activity (id,text) values ('X1','Yeni portföy');
-- upsert (uygulamanın yaptığı gibi)
insert into public.listings (id,title,deal,price) values ('L1','Moda 3+1 güncel','Satılık',120) on conflict (id) do update set title=excluded.title, price=excluded.price;

select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
select pg_temp.ok((select title from public.listings where id='L1')='Moda 3+1 güncel', 'B, A''nın ilanını görür');
update public.tasks set done=true where id='T1';
select pg_temp.ok((select count(*) from public.activity)=1, 'B hareketi görür');

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select pg_temp.ok((select count(*) from public.listings)=0 and (select count(*) from public.clients)=0 and (select count(*) from public.appts)=0, 'C diğer ofisin kayıtlarını görmez');
update public.listings set price=1 where id='L1';
delete from public.clients where id='C1';
-- C kendi randevusunu diğer ofisin müşterisine bağlamaya çalışır
insert into public.appts (id,date,time,client_id) values ('A9','2026-12-09','11:00','C1');
select pg_temp.ok((select client_id from public.appts where id='A9') is null, 'başka ofisin müşterisine bağlantı boşaltılır');
do $$ begin
  begin insert into public.listings (id,office_id,title,deal) values ('L9',(select office_id from public.members limit 0),'x','Satılık');
  exception when others then raise notice 'ok: boş ofisle ekleme reddedildi'; end;
end $$;
do $$ begin
  begin insert into public.listings (id,title,deal) values ('L1','çakma','Satılık') on conflict (id) do update set title=excluded.title;
    raise exception 'FAIL: C, A''nın ilanının üzerine yazdı';
  exception when insufficient_privilege then raise notice 'ok: C, A''nın ilanının üzerine yazamaz';
  end;
end $$;

-- rol yükseltme denemesi
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
do $$ begin
  begin update public.members set role='owner' where user_id=auth.uid(); raise exception 'FAIL: rol değişti';
  exception when insufficient_privilege then raise notice 'ok: B kendini sahip yapamaz'; end;
end $$;
update public.members set name='Berk Y.' where user_id=auth.uid();
update public.offices set name='Ele geçirildi';
do $$ begin begin perform public.new_join_code(); raise exception 'FAIL'; exception when raise_exception then raise notice 'ok: B davet kodu yenileyemez'; end; end $$;
do $$ begin begin perform public.join_office('XXXXXX','B'); raise exception 'FAIL'; exception when raise_exception then raise notice 'ok: ikinci ofise katılamaz'; end; end $$;
-- fotoğraf yükleme kuralı
insert into storage.objects (bucket_id,name) values ('photos', public.my_office_id()::text || '/L1.jpg');
do $$ begin begin insert into storage.objects (bucket_id,name) values ('photos','baska-ofis/x.jpg'); raise exception 'FAIL';
  exception when insufficient_privilege then raise notice 'ok: başka klasöre fotoğraf yüklenemez'; end; end $$;

reset role;
select pg_temp.ok((select price from public.listings where id='L1')=120, 'C''nin güncellemesi etkisiz');
select pg_temp.ok((select count(*) from public.clients where id='C1')=1, 'C''nin silmesi etkisiz');
select pg_temp.ok((select done from public.tasks where id='T1'), 'B görevi tamamladı');
select pg_temp.ok((select name from public.offices where name like 'Deniz%')='Deniz Emlak', 'B ofis adını değiştiremez');
select pg_temp.ok((select name from public.members where name like 'Berk%')='Berk Y.', 'B kendi adını değiştirebilir');
select pg_temp.ok((select updated_at > now() - interval '1 min' from public.listings where id='L1'), 'updated_at güncellenir');

-- A müşteriyi siler: randevu kalır, bağlantı boşalır
set role authenticated; select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
delete from public.clients where id='C1';
select pg_temp.ok((select client_id from public.appts where id='A1') is null, 'silinen müşterinin randevusu kalır');
select pg_temp.ok(length(public.new_join_code())=6, 'A yeni davet kodu üretir');

-- Hesap silme: A (sahip) çıkınca sahiplik B'ye geçer, ofis ve kayıtları kalır.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select public.delete_account();
reset role;
select pg_temp.ok(not exists (select 1 from auth.users where id='11111111-1111-1111-1111-111111111111'), 'A hesabı silindi');
select pg_temp.ok((select role from public.members where user_id='22222222-2222-2222-2222-222222222222')='owner', 'sahiplik B''ye geçti');
select pg_temp.ok((select count(*) from public.listings where id='L1')=1, 'ofisin ilanı kaldı');
-- C ofisinde tek kişi: ofis ve kayıtları silinir.
set role authenticated; select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select public.delete_account();
reset role;
select pg_temp.ok(not exists (select 1 from public.offices where name='Kara Emlak'), 'tek kişilik ofis silindi');
select pg_temp.ok(not exists (select 1 from auth.users where id='33333333-3333-3333-3333-333333333333'), 'C hesabı silindi');
set role anon;
do $$ begin begin perform public.delete_account(); raise exception 'FAIL'; exception when insufficient_privilege then raise notice 'ok: girişsiz hesap silinemez'; end; end $$;
reset role;
