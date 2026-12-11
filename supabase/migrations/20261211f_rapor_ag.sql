-- Canlıya uygulandı 2026-12-11 (Salih onayladı: ikisi de Premium'da).
-- Mal sahibi raporu ve ofisler arası portföy ağı.
-- Önce 20261211e_premium.sql uygulanmış olmalı (office_is_premium kullanılıyor).

-- ---------------------------------------------------------------- mal sahibi raporu
-- Teklifler ilanın içinde tutulur: [{id, date, amount, currency, clientId?, note?}], en yenisi önce.
-- Rapora yalnızca tarih ve tutar girer; müşterinin adı ya da telefonu girmez.
alter table public.listings
  add column if not exists offers jsonb not null default '[]'::jsonb
    constraint listings_offers_array check (case when jsonb_typeof(offers) = 'array' then jsonb_array_length(offers) <= 100 else false end),
  -- Mal sahibine son raporun gönderildiği gün; Panel haftalık hatırlatmayı buna göre yapar.
  add column if not exists report_sent date,
  -- Portföy ağında paylaşılsın mı. Varsayılan kapalı, portföy bazında açılır.
  add column if not exists network boolean not null default false;

create index if not exists listings_network on public.listings (district) where network;

-- ---------------------------------------------------------------- portföy ağı
-- Diğer ofisler listings tablosunu hiçbir zaman doğrudan okuyamaz (office_rows kuralı aynen kalır).
-- Ağdaki portföyler yalnızca network_listings() fonksiyonundan, seçilmiş sütunlarla gelir:
-- mal sahibinin adı ve telefonu, açıklama metni, kapanış ve komisyon bilgileri dışarı çıkmaz.

-- Ofisin ağa katılma onayı. Kayıt sırasında sorulur, Ayarlar'dan değişir; yalnızca ofis sahibi değiştirir.
-- network_tel: ofisin ağdaki diğer ofislere göstermeyi seçtiği iş telefonu (boşsa ofis telefonu kullanılır).
alter table public.offices
  add column if not exists network_optin boolean not null default false,
  add column if not exists network_optin_at timestamptz,
  add column if not exists network_tel text not null default '' constraint offices_network_tel_len check (char_length(network_tel) <= 40);
grant select (network_optin, network_optin_at, network_tel) on public.offices to authenticated;

-- Ağa katılabilir mi: onay vermiş ve Premium. (Salih ücretsiz ofisleri de isterse yalnızca bu fonksiyon değişir.)
create or replace function public.network_ok(p_office uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select network_optin from public.offices where id = p_office), false) and public.office_is_premium(p_office)
$$;
revoke all on function public.network_ok(uuid) from public, anon, authenticated;

create or replace function public.set_network(p_optin boolean, p_tel text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.i_am_owner() then raise exception 'Bu ayarı yalnızca ofis sahibi değiştirir'; end if;
  update public.offices
    set network_optin = coalesce(p_optin, false),
        network_optin_at = case when coalesce(p_optin, false) then coalesce(network_optin_at, now()) else null end,
        network_tel = left(coalesce(trim(p_tel), ''), 40)
    where id = public.my_office_id();
  -- Onayı geri çeken ofisin ilanları ağdan da çekilir.
  if not coalesce(p_optin, false) then
    update public.listings set network = false where office_id = public.my_office_id() and network;
  end if;
end $$;

-- Ofis arası paylaşıma onay veren işletmeler: yalnızca kendisi de onay vermiş ofis görür.
create or replace function public.network_offices()
returns table (id uuid, name text, tel text, since timestamptz, shared integer)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, coalesce(nullif(o.network_tel, ''), o.tel), o.network_optin_at,
         (select count(*)::int from public.listings l where l.office_id = o.id and l.network and l.status in ('Aktif', 'Opsiyonlu'))
  from public.offices o
  where public.my_office_id() is not null
    and public.network_ok(public.my_office_id())
    and o.id <> public.my_office_id()
    and public.network_ok(o.id)
  order by o.name
  limit 1000
$$;

-- Ortak satış talebi. İstemci tabloya yazamaz; yalnızca aşağıdaki fonksiyonlar yazar.
-- Talepte müşteri bilgisi tutulmaz: alıcı ya da kiracı, talep eden ofiste kalır.
create table if not exists public.network_requests (
  id            uuid primary key default gen_random_uuid(),
  listing_id    text not null references public.listings (id) on delete cascade,
  listing_title text not null default '',
  from_office   uuid not null references public.offices (id) on delete cascade,
  to_office     uuid not null references public.offices (id) on delete cascade,
  share_pct     numeric(5, 2) not null check (share_pct > 0 and share_pct <= 100), -- talep edenin alacağı komisyon payı, %
  message       text not null default '' check (char_length(message) <= 500),
  status        text not null default 'Bekliyor' check (status in ('Bekliyor', 'Kabul', 'Ret', 'İptal')),
  reply         text not null default '' check (char_length(reply) <= 500),
  created_by    uuid default auth.uid() references auth.users (id) on delete set null,
  answered_by   uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  answered_at   timestamptz,
  check (from_office <> to_office)
);
create index if not exists network_requests_from on public.network_requests (from_office, created_at desc);
create index if not exists network_requests_to on public.network_requests (to_office, created_at desc);
-- Aynı ofis aynı portföy için aynı anda tek bekleyen talep gönderebilir.
create unique index if not exists network_requests_one_pending on public.network_requests (listing_id, from_office) where status = 'Bekliyor';

alter table public.network_requests enable row level security;
revoke all on public.network_requests from anon, authenticated;
grant select on public.network_requests to authenticated;
drop policy if exists network_requests_read on public.network_requests;
create policy network_requests_read on public.network_requests for select to authenticated
  using (from_office = public.my_office_id() or to_office = public.my_office_id());

-- Ağdaki portföyler: diğer ofislerin paylaştığı aktif ve opsiyonlu ilanlar.
-- Hem paylaşan hem bakan ofis ağa onay vermiş ve Premium olmalı. Paylaşan ofisin adı ve ağ telefonu görünür.
create or replace function public.network_listings()
returns table (
  id text, office_id uuid, office_name text, office_tel text, title text, deal text, type text, price bigint, currency text,
  gross integer, net integer, rooms text, floor text, age integer, heat text, city text, district text, hood text,
  status text, photos text[], created date
)
language sql stable security definer set search_path = '' as $$
  select l.id, l.office_id, o.name, coalesce(nullif(o.network_tel, ''), o.tel), l.title, l.deal, l.type, l.price, l.currency,
         l.gross, l.net, l.rooms, l.floor, l.age, l.heat, l.city, l.district, l.hood,
         l.status, l.photos, l.created
  from public.listings l
  join public.offices o on o.id = l.office_id
  where l.network
    and l.status in ('Aktif', 'Opsiyonlu')
    and public.my_office_id() is not null
    and l.office_id <> public.my_office_id()
    and public.network_ok(public.my_office_id())
    and public.network_ok(l.office_id)
  order by l.created desc
  limit 1000
$$;

-- Ortak satış talebi gönderir. Komisyon payı talep edenin alacağı yüzde.
create or replace function public.network_request(p_listing text, p_share numeric, p_message text default '')
returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.my_office_id(); l record; rid uuid;
begin
  if me is null then raise exception 'Giriş yapılmamış'; end if;
  if not public.office_is_premium(me) then raise exception 'Portföy ağı Premium''da'; end if;
  if not public.network_ok(me) then raise exception 'Önce Ayarlar''dan ofisler arası paylaşıma onay verin'; end if;
  select id, office_id, title into l from public.listings
    where id = p_listing and network and status in ('Aktif', 'Opsiyonlu') and public.network_ok(office_id);
  if not found then raise exception 'Bu portföy artık ağda değil'; end if;
  if l.office_id = me then raise exception 'Kendi portföyünüze talep gönderemezsiniz'; end if;
  if p_share is null or p_share <= 0 or p_share > 100 then raise exception 'Komisyon payı 1 ile 100 arasında olmalı'; end if;
  if exists (select 1 from public.network_requests where listing_id = l.id and from_office = me and status = 'Bekliyor') then
    raise exception 'Bu portföy için bekleyen bir talebiniz var';
  end if;
  insert into public.network_requests (listing_id, listing_title, from_office, to_office, share_pct, message)
    values (l.id, l.title, me, l.office_id, round(p_share, 2), left(coalesce(trim(p_message), ''), 500))
    returning id into rid;
  return rid;
end $$;

-- Portföy sahibi ofis kabul ya da ret eder; talep eden ofis bekleyen talebini geri çekebilir.
create or replace function public.network_answer(p_id uuid, p_status text, p_reply text default '')
returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.my_office_id(); r public.network_requests;
begin
  if me is null then raise exception 'Giriş yapılmamış'; end if;
  select * into r from public.network_requests where id = p_id;
  if not found or (r.to_office <> me and r.from_office <> me) then raise exception 'Talep bulunamadı'; end if;
  if r.status <> 'Bekliyor' then raise exception 'Bu talep zaten cevaplandı'; end if;
  if p_status in ('Kabul', 'Ret') and r.to_office <> me then raise exception 'Talebi yalnızca portföy sahibi ofis cevaplar'; end if;
  if p_status = 'İptal' and r.from_office <> me then raise exception 'Talebi yalnızca gönderen ofis geri çeker'; end if;
  if p_status not in ('Kabul', 'Ret', 'İptal') then raise exception 'Geçersiz cevap'; end if;
  update public.network_requests
    set status = p_status, reply = left(coalesce(trim(p_reply), ''), 500), answered_by = auth.uid(), answered_at = now()
    where id = p_id;
end $$;

-- Ofisin gelen ve giden talepleri. Karşı ofisin ağ telefonu görünür (iki ofis de ağa onay verdi);
-- danışman adı gelen talepte gönderen, giden talepte kabulden sonra cevaplayan kişidir.
create or replace function public.my_network_requests()
returns table (
  id uuid, listing_id text, listing_title text, incoming boolean, other_office text, other_tel text, other_agent text,
  share_pct numeric, message text, reply text, status text, created_at timestamptz, answered_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select r.id, r.listing_id, r.listing_title, r.to_office = public.my_office_id(),
         o.name,
         coalesce(nullif(o.network_tel, ''), o.tel),
         case when r.to_office = public.my_office_id() or r.status = 'Kabul' then coalesce(m.name, '') else '' end,
         r.share_pct, r.message, r.reply, r.status, r.created_at, r.answered_at
  from public.network_requests r
  join public.offices o on o.id = case when r.to_office = public.my_office_id() then r.from_office else r.to_office end
  left join public.members m on m.user_id = case when r.to_office = public.my_office_id() then r.created_by else r.answered_by end
  where public.my_office_id() is not null and (r.from_office = public.my_office_id() or r.to_office = public.my_office_id())
  order by r.created_at desc
  limit 200
$$;

revoke all on function public.set_network(boolean, text), public.network_offices(), public.network_listings(), public.network_request(text, numeric, text), public.network_answer(uuid, text, text), public.my_network_requests() from public, anon;
grant execute on function public.set_network(boolean, text), public.network_offices(), public.network_listings(), public.network_request(text, numeric, text), public.network_answer(uuid, text, text), public.my_network_requests() to authenticated;
