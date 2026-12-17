-- Yönetici ekranı (Salih, 2026-12-17: "Yönetici ekranını benim göreceğim sadece").
-- Kayıtlı ofisleri, kuran kişinin e-postasını, kayıt ve son giriş tarihlerini, kişi/ilan/müşteri sayılarını
-- ve ofise bağlanmamış hesapları tek çağrıda verir.
--
-- Koruma sunucuda: yönetici listesi app_admins tablosunda durur. Tabloda RLS açık ve hiçbir kural yok, istemciler
-- okuyamaz ve yazamaz. admin_overview() yalnızca çağıran auth.uid() bu tablodaysa veri döndürür, değilse null.
-- Bu dosyada e-posta ya da kullanıcı kimliği yazmaz (depo herkese açık). Yönetici, Supabase SQL ekranından eklenir:
--   insert into public.app_admins (user_id) select id from auth.users where email = '<yönetici e-postası>';
-- Apple'ın inceleme hesabı bu tabloya eklenmemeli.

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from public, anon, authenticated;

-- Uygulama yönetici bölümünü göstermek için sorar; kim olduğunu değil yalnızca evet/hayır döner.
create or replace function public.am_i_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.app_admins where user_id = auth.uid())
$$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    return null;
  end if;
  return jsonb_build_object(
    'generated_at', now(),
    'offices', coalesce((
      select jsonb_agg(row_to_json(t) order by t.created_at)
      from (
        select o.id, o.name, o.created_at, o.plan, o.plan_until,
               cu.email as owner_email,
               (o.created_by = auth.uid()) as mine,
               (select count(*) from public.members m where m.office_id = o.id) as members,
               (select count(*) from public.listings l where l.office_id = o.id) as listings,
               (select count(*) from public.clients c where c.office_id = o.id) as clients,
               (select max(u.last_sign_in_at) from public.members m join auth.users u on u.id = m.user_id where m.office_id = o.id) as last_sign_in,
               greatest(
                 (select max(l.updated_at) from public.listings l where l.office_id = o.id),
                 (select max(c.updated_at) from public.clients c where c.office_id = o.id)
               ) as last_record,
               coalesce((
                 select jsonb_agg(jsonb_build_object('name', m.name, 'email', u.email, 'role', m.role) order by m.joined_at)
                 from public.members m join auth.users u on u.id = m.user_id where m.office_id = o.id
               ), '[]'::jsonb) as team
        from public.offices o
        left join auth.users cu on cu.id = o.created_by
      ) t
    ), '[]'::jsonb),
    'loose_users', coalesce((
      select jsonb_agg(jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in', u.last_sign_in_at) order by u.created_at)
      from auth.users u
      where not exists (select 1 from public.members m where m.user_id = u.id)
        and not exists (select 1 from public.offices o where o.created_by = u.id)
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.am_i_admin() from public, anon;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.am_i_admin() to authenticated;
grant execute on function public.admin_overview() to authenticated;
