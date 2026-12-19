-- Salih 19 Aralık 2026: "Evet, uzat" — herkese ücretsiz Premium dönemi 17 Haziran 2027'den 31 Aralık 2027'ye uzar.
-- Apple'a yeni sürüm gerekmez: 1.0.1 ofisin kendi bitiş tarihine bakar, 1.0.2 daha geç tarih varsa onu kullanır.
update public.offices set plan_until = timestamptz '2027-12-31 23:59:59+03'
 where plan = 'premium' and plan_until = timestamptz '2027-06-17 23:59:59+03';

create or replace function public.office_is_premium(p_office uuid)
 returns boolean language sql stable security definer set search_path to ''
as $function$
  select now() <= timestamptz '2027-12-31 23:59:59+03'
    or coalesce((select plan = 'premium' and (plan_until is null or plan_until > now()) from public.offices where id = p_office), false)
$function$;

create or replace function public.create_office(p_name text, p_member_name text)
 returns public.offices language plpgsql security definer set search_path to ''
as $function$
declare o public.offices;
begin
  if auth.uid() is null then raise exception 'Giriş yapılmamış'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'Zaten bir ofise üyesiniz'; end if;
  -- 30 gün ya da ücretsiz dönemin sonu (31 Aralık 2027), hangisi daha geçse.
  insert into public.offices (name, created_by, plan, plan_until)
    values (coalesce(nullif(trim(p_name), ''), 'Emlak Ofisi'), auth.uid(), 'premium',
            greatest(now() + interval '30 days', timestamptz '2027-12-31 23:59:59+03'))
    returning * into o;
  insert into public.members (office_id, user_id, name, role) values (o.id, auth.uid(), coalesce(trim(p_member_name), ''), 'owner');
  return o;
end $function$;
