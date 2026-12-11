-- Salih onayıyla 2026-12-11'de canlı veritabanına uygulandı.
-- Premium üyelik: ofis başına plan ve bitiş tarihi. Uygulama bu sütunlar yokken de çalışır (herkes ücretsiz sayılır).
-- Plan yalnızca sunucu tarafında değişir (ileride ödeme doğrulaması); uygulama bu sütunları yazamaz,
-- çünkü offices tablosunda istemciye yalnızca (name, tel) güncelleme izni var.
alter table public.offices
  add column if not exists plan text not null default 'free' check (plan in ('free', 'premium')),
  add column if not exists plan_until timestamptz;

-- offices tablosunda okuma izni sütun bazında; yeni sütunlar okunabilsin (yazma izni verilmez).
grant select (plan, plan_until) on public.offices to authenticated;

create or replace function public.office_is_premium(p_office uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select plan = 'premium' and (plan_until is null or plan_until > now()) from public.offices where id = p_office), false)
$$;

-- Ücretsiz sınırlar: 20 aktif/opsiyonlu portföy, 50 müşteri. Yalnızca YENİ kayıtta (ve pasiften aktife geçişte) bakılır;
-- var olan kayıtları düzenlemek ve uygulamanın eşitleme (upsert) çağrıları etkilenmez. Sınırı aşan eski kayıtlar silinmez.
create or replace function public.enforce_free_listing_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status not in ('Aktif', 'Opsiyonlu') then return new; end if;
  if tg_op = 'UPDATE' and old.status in ('Aktif', 'Opsiyonlu') then return new; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.listings where id = new.id) then return new; end if;
  if public.office_is_premium(new.office_id) then return new; end if;
  if (select count(*) from public.listings where office_id = new.office_id and status in ('Aktif', 'Opsiyonlu') and id <> new.id) >= 20 then
    raise exception 'Ücretsiz sürümde en çok 20 aktif portföy olabilir';
  end if;
  return new;
end $$;

create or replace function public.enforce_free_client_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.clients where id = new.id) then return new; end if;
  if public.office_is_premium(new.office_id) then return new; end if;
  if (select count(*) from public.clients where office_id = new.office_id) >= 50 then
    raise exception 'Ücretsiz sürümde en çok 50 müşteri kaydedilebilir';
  end if;
  return new;
end $$;

drop trigger if exists listings_free_limit on public.listings;
create trigger listings_free_limit before insert or update of status on public.listings
  for each row execute function public.enforce_free_listing_limit();
drop trigger if exists clients_free_limit on public.clients;
create trigger clients_free_limit before insert on public.clients
  for each row execute function public.enforce_free_client_limit();

-- Ekip: ücretsiz ofise davet koduyla yeni danışman katılamaz. Bugün zaten ekibi olan ofisler
-- (karar Salih'te: ya Premium'a geçirilir ya da mevcut ekip korunur) bu kuraldan etkilenmez, çünkü yalnızca yeni katılım engellenir.
create or replace function public.join_office(p_code text, p_member_name text) returns public.offices
language plpgsql security definer set search_path = '' as $$
declare o public.offices;
begin
  if auth.uid() is null then raise exception 'Giriş yapılmamış'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'Zaten bir ofise üyesiniz'; end if;
  select * into o from public.offices where join_code = upper(trim(p_code));
  if not found then raise exception 'Davet kodu bulunamadı'; end if;
  if not public.office_is_premium(o.id) then
    raise exception 'Bu ofis ücretsiz sürümde; danışman eklemek için ofis sahibinin Premium''a geçmesi gerekir';
  end if;
  insert into public.members (office_id, user_id, name, role) values (o.id, auth.uid(), coalesce(trim(p_member_name), ''), 'agent');
  return o;
end $$;

-- Yardımcı ve tetikleyici fonksiyonlar istemciden doğrudan çağrılmaz.
revoke all on function public.office_is_premium(uuid) from public, anon, authenticated;
revoke all on function public.enforce_free_listing_limit() from public, anon, authenticated;
revoke all on function public.enforce_free_client_limit() from public, anon, authenticated;
