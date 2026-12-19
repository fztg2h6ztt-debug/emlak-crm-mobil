-- Kullanıcı yorumları (2026-12-19): ilanda "Kat sayısı" ve ofis sahibinin kendi sözleşme şablonları.
-- Salih'in onayıyla uygulanır. Geri alma: supabase/geri-al/20261219c_kat_sayisi_sozlesme_sablonlari.sql
--
-- 1) listings.floors: binanın toplam kat sayısı. Boş bırakılabilir; eski kayıtlar etkilenmez (null).
--    Uygulama yalnızca bu sütun varsa yazar; sütun yokken ilan kaydı bozulmaz.
-- 2) contract_templates: ofise özel sözleşme şablonları. Ofisteki herkes okur ve kullanır,
--    yalnızca ofis sahibi ekler, değiştirir ve siler. Başka ofis göremez.

alter table public.listings add column if not exists floors smallint;
alter table public.listings drop constraint if exists listings_floors_range;
alter table public.listings add constraint listings_floors_range check (floors is null or (floors between 0 and 200));

create table if not exists public.contract_templates (
  id          text primary key,
  office_id   uuid not null default public.my_office_id() references public.offices (id) on delete cascade,
  title       text not null constraint contract_templates_title_len check (char_length(title) between 1 and 120),
  body        text not null default '' constraint contract_templates_body_len check (char_length(body) <= 20000),
  signs       text not null default '' constraint contract_templates_signs_len check (char_length(signs) <= 300),
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);
create index if not exists contract_templates_office on public.contract_templates (office_id);
alter table public.contract_templates enable row level security;
revoke all on public.contract_templates from public, anon;
grant select, insert, update, delete on public.contract_templates to authenticated;

drop policy if exists contract_templates_read on public.contract_templates;
create policy contract_templates_read on public.contract_templates for select to authenticated
  using (office_id = public.my_office_id());
drop policy if exists contract_templates_owner_write on public.contract_templates;
create policy contract_templates_owner_write on public.contract_templates for all to authenticated
  using (office_id = public.my_office_id() and public.i_am_owner())
  with check (office_id = public.my_office_id() and public.i_am_owner());
