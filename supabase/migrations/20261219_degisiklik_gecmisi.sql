-- Alan bazında değişiklik geçmişi (Salih, 2026-12-17: "İşlem geçmişi tutulmalı; kim hangi bilgiyi değiştirdiği görülebilmeli").
-- İlan ve müşteri kayıtlarında her ekleme, değişiklik ve silme için kim, ne zaman, hangi alan, eski ve yeni değer saklanır.
--
-- Kayıtları veritabanının kendisi yazar (tetikleyici): uygulama, eski sürümler ve SQL ekranından yapılanlar da yakalanır,
-- uygulama bu tabloya hiçbir şey yazamaz, değiştiremez, silemez. Herkes yalnızca kendi ofisinin geçmişini görür.
-- Ofis silinince (hesap silme) geçmişi de silinir. Mevcut tablolara ve sütunlara dokunulmaz.

create table if not exists public.change_log (
  id         bigint generated always as identity primary key,
  office_id  uuid not null references public.offices (id) on delete cascade,
  tbl        text not null check (tbl in ('listings', 'clients')),
  record_id  text not null,
  op         text not null check (op in ('insert', 'update', 'delete')),
  -- Değişiklikte: {"alan": {"old": eski, "new": yeni}, ...}. Silmede: kaydın son hali. Eklemede: boş.
  changes    jsonb,
  -- Kaydın o anki başlığı ya da adı: silinmiş kayıtlarda da ne olduğu görünsün.
  label      text not null default '',
  user_id    uuid references auth.users (id) on delete set null,
  at         timestamptz not null default now()
);

create index if not exists change_log_record on public.change_log (office_id, tbl, record_id, at desc);
create index if not exists change_log_office on public.change_log (office_id, at desc);

alter table public.change_log enable row level security;
revoke all on public.change_log from public, anon, authenticated;
grant select on public.change_log to authenticated;
drop policy if exists change_log_read on public.change_log;
create policy change_log_read on public.change_log for select to authenticated using (office_id = public.my_office_id());

create or replace function public.log_field_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb; n jsonb; diff jsonb := '{}'::jsonb; k text;
  -- Sunucunun kendi tuttuğu alanlar geçmişe yazılmaz.
  skip constant text[] := array['id', 'office_id', 'created_by', 'updated_at'];
  oid uuid; lbl text;
begin
  if tg_op = 'INSERT' then
    n := to_jsonb(new); oid := new.office_id;
    lbl := coalesce(n ->> 'title', n ->> 'name', '');
    insert into public.change_log (office_id, tbl, record_id, op, changes, label, user_id)
    values (oid, tg_table_name, new.id, 'insert', null, lbl, auth.uid());
    return null;
  end if;

  if tg_op = 'DELETE' then
    o := to_jsonb(old); oid := old.office_id;
    -- Ofisin kendisi silinirken (hesap silme) kayıt tutulmaz; ofisle birlikte geçmiş de gider.
    if not exists (select 1 from public.offices where id = oid) then return null; end if;
    lbl := coalesce(o ->> 'title', o ->> 'name', '');
    insert into public.change_log (office_id, tbl, record_id, op, changes, label, user_id)
    values (oid, tg_table_name, old.id, 'delete', o - skip, lbl, auth.uid());
    return null;
  end if;

  o := to_jsonb(old); n := to_jsonb(new); oid := new.office_id;
  for k in select jsonb_object_keys(n) loop
    if k = any (skip) then continue; end if;
    if (o -> k) is distinct from (n -> k) then
      diff := diff || jsonb_build_object(k, jsonb_build_object('old', o -> k, 'new', n -> k));
    end if;
  end loop;
  -- Aynı içerikle yeniden kaydetme (uygulama tüm kaydı gönderir) geçmişe boş satır eklemez.
  if diff = '{}'::jsonb then return null; end if;
  lbl := coalesce(n ->> 'title', n ->> 'name', '');
  insert into public.change_log (office_id, tbl, record_id, op, changes, label, user_id)
  values (oid, tg_table_name, new.id, 'update', diff, lbl, auth.uid());
  return null;
end $$;

revoke all on function public.log_field_changes() from public, anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['listings', 'clients'] loop
    execute format('drop trigger if exists field_history on public.%I', t);
    execute format('create trigger field_history after insert or update or delete on public.%I for each row execute function public.log_field_changes()', t);
  end loop;
end $$;
