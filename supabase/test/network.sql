-- Portföy ağı erişim testi. Sırayla: test/stub.sql, schema.sql, migrations/20261211e_premium.sql,
-- migrations/20261211f_rapor_ag.sql, bu dosya.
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

-- A: Deniz Emlak (Premium), C: Kara Emlak (Premium), D: Ova Emlak (ücretsiz)
set role authenticated;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select (public.create_office('Deniz Emlak', 'Ali')).name;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select (public.create_office('Kara Emlak', 'Cem')).name;
reset role;
insert into auth.users values ('44444444-4444-4444-4444-444444444444', 'd@x');
set role authenticated;
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select (public.create_office('Ova Emlak', 'Dila')).name;
reset role;
update public.offices set plan = 'premium' where name in ('Deniz Emlak', 'Kara Emlak');
update public.offices set tel = '0212 000 00 01' where name = 'Deniz Emlak';
update public.offices set tel = '0216 000 00 03' where name = 'Kara Emlak';

-- Onay: yalnızca sahip verir; C ağ için ayrı bir telefon seçer.
set role authenticated;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.fails($$update public.offices set network_optin = true$$, 'onay sütunu doğrudan yazılamaz');
select pg_temp.ok((select count(*) from public.network_offices()) = 0, 'onaysız ofis dizini görmez');
select public.set_network(true, '');
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select public.set_network(true, '0555 000 00 33');
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select public.set_network(true, '');
reset role;
insert into auth.users values ('55555555-5555-5555-5555-555555555555', 'e@x');
insert into public.members (office_id, user_id, name, role) select id, '55555555-5555-5555-5555-555555555555', 'Ece', 'agent' from public.offices where name = 'Kara Emlak';
set role authenticated;
select pg_temp.as_user('55555555-5555-5555-5555-555555555555');
select pg_temp.fails($$select public.set_network(false, '')$$, 'danışman onayı değiştiremez');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((select count(*) from public.network_offices()) = 1, 'A dizinde yalnızca onaylı Premium ofisi (C) görür');
select pg_temp.ok((select tel from public.network_offices()) = '0555 000 00 33', 'C''nin seçtiği ağ telefonu görünür');
reset role;

-- A iki ilan ekler; yalnızca biri ağda.
set role authenticated;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
insert into public.listings (id, title, deal, price, district, hood, owner, owner_tel, descr, network)
  values ('L1', 'Moda 3+1', 'Satılık', 100, 'Kadıköy', 'Caferağa', 'Nurten Aksoy', '0532 555 01 12', 'Kapı kodu 1234', true),
         ('L2', 'Göztepe 2+1', 'Satılık', 90, 'Kadıköy', 'Göztepe', 'Kemal', '0533', '', false);
update public.listings set offers = '[{"id":"o1","date":"2026-12-10","amount":95}]'::jsonb, report_sent = '2026-12-10' where id = 'L1';
select pg_temp.ok((select jsonb_array_length(offers) from public.listings where id = 'L1') = 1, 'teklif kaydedildi');
select pg_temp.fails($$update public.listings set offers = '{"a":1}'::jsonb where id = 'L1'$$, 'teklifler dizi olmalı');
select pg_temp.ok((select count(*) from public.network_listings()) = 0, 'kendi ilanı ağ listesinde çıkmaz');

-- C ağı görür ama listings tablosunu göremez.
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select pg_temp.ok((select count(*) from public.listings) = 0, 'C diğer ofisin listings satırlarını görmez');
select pg_temp.ok((select count(*) from public.network_listings()) = 1, 'C ağda yalnızca paylaşılan ilanı görür');
select pg_temp.ok((select office_name = 'Deniz Emlak' and office_tel = '0212 000 00 01' from public.network_listings()), 'paylaşan ofisin adı ve telefonu görünür');
select pg_temp.ok((select to_jsonb(n) from public.network_listings() n) ?| array['owner', 'owner_tel', 'descr', 'offers', 'commission', 'closed_price', 'buyer_id'] = false,
  'mal sahibi, telefonu, açıklama, teklif ve komisyon ağa çıkmaz');
select pg_temp.fails($$insert into public.network_requests (listing_id, from_office, to_office, share_pct) select 'L1', public.my_office_id(), office_id, 50 from public.network_listings()$$,
  'tabloya doğrudan yazılamaz');
select pg_temp.fails($$select public.network_request('L2', 50, '')$$, 'ağda olmayan ilana talep gönderilemez');
select pg_temp.fails($$select public.network_request('L1', 0, '')$$, 'komisyon payı sıfır olamaz');
select public.network_request('L1', 50, 'Uygun alıcım var');
select pg_temp.fails($$select public.network_request('L1', 40, '')$$, 'aynı ilana ikinci bekleyen talep gönderilemez');
select pg_temp.fails($$select public.network_answer((select id from public.network_requests limit 1), 'Kabul', '')$$, 'talep eden kendi talebini kabul edemez');
select pg_temp.fails($$update public.network_requests set status = 'Kabul'$$, 'talep tablosu doğrudan güncellenemez');

-- D (ücretsiz) ağı göremez, talep gönderemez.
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
select pg_temp.ok((select count(*) from public.network_listings()) = 0, 'ücretsiz ofis ağı görmez');
select pg_temp.ok((select count(*) from public.network_offices()) = 0, 'ücretsiz ofis dizini görmez');
select pg_temp.fails($$select public.network_request('L1', 50, '')$$, 'ücretsiz ofis talep gönderemez');
select pg_temp.ok((select count(*) from public.network_requests) = 0, 'D başka ofislerin taleplerini görmez');

-- A talebi görür ve kabul eder.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select pg_temp.ok((select incoming and other_office = 'Kara Emlak' and other_agent = 'Cem' and other_tel = '0555 000 00 33' from public.my_network_requests()), 'A gelen talebi gönderenle görür');
select pg_temp.ok((select message from public.my_network_requests()) = 'Uygun alıcım var', 'mesaj görünür');
select public.network_answer((select id from public.network_requests limit 1), 'Kabul', 'Arayın');
select pg_temp.fails($$select public.network_answer((select id from public.network_requests limit 1), 'Ret', '')$$, 'cevaplanan talep yeniden cevaplanamaz');

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select pg_temp.ok((select status = 'Kabul' and other_tel = '0212 000 00 01' and other_agent = 'Ali' and reply = 'Arayın' from public.my_network_requests()), 'kabulden sonra C sahibin telefonunu görür');

-- A ilanı ağdan çekince C göremez; A'nın Premium'u bitince de görünmez.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
update public.listings set network = false where id = 'L1';
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select pg_temp.ok((select count(*) from public.network_listings()) = 0, 'ağdan çekilen ilan görünmez');
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
update public.listings set network = true where id = 'L1';
reset role;
update public.offices set plan_until = now() - interval '1 day' where name = 'Deniz Emlak';
set role authenticated;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select pg_temp.ok((select count(*) from public.network_listings()) = 0, 'Premium''u biten ofisin ilanı ağdan düşer');

-- A onayını geri çekince ilanları ağdan çekilir.
set role authenticated;
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
select public.set_network(false, '');
select pg_temp.ok(not (select network from public.listings where id = 'L1'), 'onay geri çekilince ilan ağdan çekilir');
select public.set_network(true, '');
update public.listings set network = true where id = 'L1';
reset role;

-- Talep gönderen iptal edebilir (yeni talep, A tekrar Premium).
reset role;
update public.offices set plan_until = null where name = 'Deniz Emlak';
set role authenticated;
select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
select public.network_request('L1', 30, '');
select public.network_answer((select id from public.my_network_requests() where status = 'Bekliyor'), 'İptal', '');
select pg_temp.ok((select count(*) from public.my_network_requests() where status = 'İptal') = 1, 'gönderen talebini geri çeker');

set role anon;
do $$ begin begin perform public.network_listings(); raise exception 'FAIL'; exception when insufficient_privilege then raise notice 'ok: girişsiz ağ okunamaz'; end; end $$;
reset role;
