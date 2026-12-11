-- Emlak CRM veritabanı şeması.
-- Supabase panelinde: SQL Editor > New query > bu dosyanın tamamını yapıştırın > Run.
-- Birden fazla kez çalıştırılabilir; var olan tabloları ve verileri silmez.

-- ---------------------------------------------------------------- ofis ve üyeler

create table if not exists public.offices (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Emlak Ofisi',
  tel         text not null default '',
  join_code   text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

-- Bir kullanıcı tek bir ofise üyedir.
create table if not exists public.members (
  office_id  uuid not null references public.offices (id) on delete cascade,
  user_id    uuid not null unique references auth.users (id) on delete cascade,
  name       text not null default '',
  role       text not null default 'agent' check (role in ('owner', 'agent')),
  joined_at  timestamptz not null default now(),
  primary key (office_id, user_id)
);

-- Oturumdaki kullanıcının ofisi. Kurallar bunun üzerinden çalışır.
create or replace function public.my_office_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select office_id from public.members where user_id = auth.uid()
$$;

create or replace function public.i_am_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = auth.uid() and role = 'owner')
$$;

-- ---------------------------------------------------------------- kayıtlar

create table if not exists public.listings (
  id          text primary key,
  office_id   uuid not null default public.my_office_id() references public.offices (id) on delete cascade,
  title       text not null,
  deal        text not null check (deal in ('Satılık', 'Kiralık')),
  type        text not null default 'Daire',
  price       bigint not null default 0 check (price >= 0),
  gross       integer,
  net         integer,
  rooms       text not null default '',
  floor       text not null default '',
  age         integer,
  heat        text not null default '',
  city        text not null default '',
  district    text not null default '',
  hood        text not null default '',
  owner       text not null default '',
  owner_tel   text not null default '',
  status      text not null default 'Aktif' check (status in ('Aktif', 'Opsiyonlu', 'Satıldı', 'Kiralandı', 'Pasif')),
  descr       text not null default '',
  photo       text not null default '',            -- kapak fotoğrafı, photos[1] ile aynı
  photos      text[] not null default '{}' constraint listings_photos_max check (cardinality(photos) <= 15),
  closed_at   date,                                -- satış ya da kira kapanışı
  closed_price bigint check (closed_price >= 0),
  buyer_id    text,                                -- alıcı ya da kiracı; eşitleme sırası yüzünden yabancı anahtar yok
  commission  bigint check (commission >= 0),
  commission_paid boolean not null default false,
  auth_until  date,                                -- yetki belgesinin bitişi
  sahibinden  text not null default '' constraint listings_sahibinden_len check (char_length(sahibinden) <= 300), -- sahibinden.com bağlantısı ya da ilan no
  created     date not null default current_date,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

-- Eski kurulumlar için: yukarıdaki yeni sütunları ekler (bkz. migrations/20261211_coklu_foto_komisyon_yetki.sql).
alter table public.listings add column if not exists photos text[] not null default '{}';
alter table public.listings add column if not exists closed_at date;
alter table public.listings add column if not exists closed_price bigint check (closed_price >= 0);
alter table public.listings add column if not exists buyer_id text;
alter table public.listings add column if not exists commission bigint check (commission >= 0);
alter table public.listings add column if not exists commission_paid boolean not null default false;
alter table public.listings add column if not exists auth_until date;
alter table public.listings add column if not exists sahibinden text not null default '';
alter table public.clients add column if not exists notes jsonb not null default '[]'::jsonb;

create table if not exists public.clients (
  id          text primary key,
  office_id   uuid not null default public.my_office_id() references public.offices (id) on delete cascade,
  name        text not null,
  tel         text not null default '',
  kind        text not null default 'Alıcı' check (kind in ('Alıcı', 'Kiracı', 'Satıcı', 'Ev sahibi')),
  heat        text not null default 'Ilık' check (heat in ('Sıcak', 'Ilık', 'Soğuk')),
  type        text not null default '',
  rooms       text not null default '',
  district    text not null default '',
  bud_min     bigint,
  bud_max     bigint,
  note        text not null default '',
  notes       jsonb not null default '[]'::jsonb  -- görüşme notu geçmişi, en yenisi önce
              constraint clients_notes_array check (case when jsonb_typeof(notes) = 'array' then jsonb_array_length(notes) <= 200 else false end),
  created     date not null default current_date,
  last        date,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

create table if not exists public.appts (
  id          text primary key,
  office_id   uuid not null default public.my_office_id() references public.offices (id) on delete cascade,
  date        date not null,
  time        text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  kind        text not null default 'Yer gösterme',
  client_id   text references public.clients (id) on delete set null,
  listing_id  text references public.listings (id) on delete set null,
  note        text not null default '',
  done        boolean not null default false,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

create table if not exists public.tasks (
  id          text primary key,
  office_id   uuid not null default public.my_office_id() references public.offices (id) on delete cascade,
  text        text not null,
  due         date,
  done        boolean not null default false,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

-- Son hareketler: yalnızca eklenir.
create table if not exists public.activity (
  id         text primary key,
  office_id  uuid not null default public.my_office_id() references public.offices (id) on delete cascade,
  at         timestamptz not null default now(),
  text       text not null,
  user_id    uuid default auth.uid() references auth.users (id) on delete set null
);

create index if not exists listings_office on public.listings (office_id);
create index if not exists clients_office on public.clients (office_id);
create index if not exists appts_office on public.appts (office_id, date);
create index if not exists tasks_office on public.tasks (office_id);
create index if not exists activity_office on public.activity (office_id, at desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['listings', 'clients', 'appts', 'tasks'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- erişim kuralları (RLS)
-- Her kullanıcı yalnızca kendi ofisinin kayıtlarını görür ve değiştirir.

-- Para birimi (sonradan eklendi; eski kurulumlarda da çalışsın diye ayrı).
alter table public.listings add column if not exists currency text not null default 'TRY';
alter table public.clients  add column if not exists currency text not null default 'TRY';

alter table public.offices  enable row level security;
alter table public.members  enable row level security;
alter table public.listings enable row level security;
alter table public.clients  enable row level security;
alter table public.appts    enable row level security;
alter table public.tasks    enable row level security;
alter table public.activity enable row level security;

drop policy if exists office_read on public.offices;
create policy office_read on public.offices for select to authenticated using (id = public.my_office_id());
drop policy if exists office_edit on public.offices;
create policy office_edit on public.offices for update to authenticated
  using (id = public.my_office_id() and public.i_am_owner()) with check (id = public.my_office_id());

-- Üye yalnızca adını, sahip yalnızca ofis adını ve telefonunu değiştirebilir;
-- rol ve davet kodu sütunları istemciden değiştirilemez.
revoke update on public.members from anon, authenticated;
grant update (name) on public.members to authenticated;
revoke update on public.offices from anon, authenticated;
grant update (name, tel) on public.offices to authenticated;

-- Yeni Supabase projelerinde tablolar Data API'ye kendiliğinden açılmıyor;
-- giriş yapmış kullanıcıya gereken yetkiler açıkça verilir (satırları RLS süzer).
grant usage on schema public to authenticated;
grant select on public.offices, public.members to authenticated;
grant delete on public.members to authenticated;
grant select, insert, update, delete on public.listings, public.clients, public.appts, public.tasks to authenticated;
grant select, insert on public.activity to authenticated;

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (office_id = public.my_office_id());
-- Kişi kendi adını değiştirebilir.
drop policy if exists members_self_edit on public.members;
create policy members_self_edit on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and office_id = public.my_office_id());
-- Ofis sahibi başkasını çıkarabilir; herkes kendisi ayrılabilir (sahip hariç).
drop policy if exists members_remove on public.members;
create policy members_remove on public.members for delete to authenticated
  using (office_id = public.my_office_id() and ((public.i_am_owner() and user_id <> auth.uid()) or (user_id = auth.uid() and role <> 'owner')));

do $$ declare t text; begin
  foreach t in array array['listings', 'clients', 'appts', 'tasks'] loop
    execute format('drop policy if exists office_rows on public.%I', t);
    execute format('create policy office_rows on public.%I for all to authenticated using (office_id = public.my_office_id()) with check (office_id = public.my_office_id())', t);
  end loop;
end $$;

drop policy if exists activity_read on public.activity;
create policy activity_read on public.activity for select to authenticated using (office_id = public.my_office_id());
drop policy if exists activity_add on public.activity;
create policy activity_add on public.activity for insert to authenticated with check (office_id = public.my_office_id() and user_id = auth.uid());

-- Randevu yalnızca aynı ofisin müşterisine ve ilanına bağlanabilir;
-- başka ofisin kaydına verilen bağlantı boşaltılır.
create or replace function public.check_appt_refs() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.client_id is not null and not exists (select 1 from public.clients where id = new.client_id and office_id = new.office_id) then
    new.client_id = null;
  end if;
  if new.listing_id is not null and not exists (select 1 from public.listings where id = new.listing_id and office_id = new.office_id) then
    new.listing_id = null;
  end if;
  return new;
end $$;
drop trigger if exists appt_refs on public.appts;
create trigger appt_refs before insert or update on public.appts for each row execute function public.check_appt_refs();

-- ---------------------------------------------------------------- ofis kurma ve katılma

create or replace function public.create_office(p_name text, p_member_name text) returns public.offices
language plpgsql security definer set search_path = '' as $$
declare o public.offices;
begin
  if auth.uid() is null then raise exception 'Giriş yapılmamış'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'Zaten bir ofise üyesiniz'; end if;
  insert into public.offices (name, created_by) values (coalesce(nullif(trim(p_name), ''), 'Emlak Ofisi'), auth.uid()) returning * into o;
  insert into public.members (office_id, user_id, name, role) values (o.id, auth.uid(), coalesce(trim(p_member_name), ''), 'owner');
  return o;
end $$;

create or replace function public.join_office(p_code text, p_member_name text) returns public.offices
language plpgsql security definer set search_path = '' as $$
declare o public.offices;
begin
  if auth.uid() is null then raise exception 'Giriş yapılmamış'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'Zaten bir ofise üyesiniz'; end if;
  select * into o from public.offices where join_code = upper(trim(p_code));
  if not found then raise exception 'Davet kodu bulunamadı'; end if;
  insert into public.members (office_id, user_id, name, role) values (o.id, auth.uid(), coalesce(trim(p_member_name), ''), 'agent');
  return o;
end $$;

-- Sahip, eski kod başkasının eline geçtiyse yeni davet kodu üretir.
create or replace function public.new_join_code() returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not public.i_am_owner() then raise exception 'Yalnızca ofis sahibi'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  update public.offices set join_code = c where id = public.my_office_id();
  return c;
end $$;

-- Hesabı silme (App Store ve Google Play bunu uygulama içinde ister).
-- Ofis sahibi ayrılırken ofiste başka danışman varsa sahiplik en eski üyeye geçer;
-- tek kişiyse ofis ve tüm kayıtları silinir. Kişinin eklediği kayıtlar ofiste kalır.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare m public.members; heir uuid;
begin
  if auth.uid() is null then raise exception 'Giriş yapılmamış'; end if;
  select * into m from public.members where user_id = auth.uid();
  if found and m.role = 'owner' then
    select user_id into heir from public.members where office_id = m.office_id and user_id <> auth.uid() order by joined_at limit 1;
    if heir is null then
      delete from public.offices where id = m.office_id;
    else
      update public.members set role = 'owner' where user_id = heir;
    end if;
  end if;
  delete from public.members where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.create_office(text, text), public.join_office(text, text), public.new_join_code(), public.delete_account() from public, anon;
grant execute on function public.create_office(text, text), public.join_office(text, text), public.new_join_code(), public.delete_account() to authenticated;

-- ---------------------------------------------------------------- canlı güncelleme
-- Ofisteki biri kayıt değiştirince diğer telefonlar anında görür.

do $$ declare t text; begin
  foreach t in array array['listings', 'clients', 'appts', 'tasks', 'activity', 'offices'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- ilan fotoğrafları
-- "photos" klasörü herkese açık okunur (ilan paylaşımında görünsün diye);
-- yalnızca ofis üyeleri kendi ofislerinin klasörüne yükleyip silebilir.

insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;

drop policy if exists photos_upload on storage.objects;
create policy photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = public.my_office_id()::text);
drop policy if exists photos_list on storage.objects;
create policy photos_list on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = public.my_office_id()::text);
drop policy if exists photos_delete on storage.objects;
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = public.my_office_id()::text);
