-- Salih 19 Aralık 2026: "Kayıt olan sistemde kim varsa herkes premium olsun."
-- App Store'daki 1.0.1 yalnız ofisin kendi bitiş tarihine bakıyor; 30 günlük denemedeki ofislerde
-- Ocak'ta ofis ağı, rapor ve sunum bölümleri boş kalırdı. Mevcut ofisler ve bundan sonra açılanlar
-- en az ücretsiz dönemin sonuna (17 Haziran 2027) kadar Premium olur. Daha geç ya da süresiz olanlara dokunulmaz.

update public.offices
   set plan = 'premium', plan_until = timestamptz '2027-06-17 23:59:59+03'
 where plan_until is not null and plan_until < timestamptz '2027-06-17 23:59:59+03';

create or replace function public.create_office(p_name text, p_member_name text)
 returns public.offices
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare o public.offices;
begin
  if auth.uid() is null then raise exception 'Giriş yapılmamış'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'Zaten bir ofise üyesiniz'; end if;
  -- 30 gün ya da ücretsiz dönemin sonu (17 Haziran 2027), hangisi daha geçse.
  insert into public.offices (name, created_by, plan, plan_until)
    values (coalesce(nullif(trim(p_name), ''), 'Emlak Ofisi'), auth.uid(), 'premium',
            greatest(now() + interval '30 days', timestamptz '2027-06-17 23:59:59+03'))
    returning * into o;
  insert into public.members (office_id, user_id, name, role) values (o.id, auth.uid(), coalesce(trim(p_member_name), ''), 'owner');
  return o;
end $function$;
