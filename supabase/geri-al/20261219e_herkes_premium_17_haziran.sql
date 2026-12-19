-- Geri alma: 20261219e_herkes_premium_17_haziran.sql
-- 1) 30 günlük denemedeki 6 ofisin eski bitiş tarihleri (19 Aralık 2026 12:5x UTC'de okundu).
update public.offices o set plan_until = v.eski
  from (values
    ('Premium', timestamptz '2027-01-14 13:18:54.962028+00'),
    ('Gariban Dostu', timestamptz '2027-01-14 14:26:17.496865+00'),
    ('Trade First Gayrimenkul', timestamptz '2027-01-15 10:03:16.671879+00'),
    ('Tekinel', timestamptz '2027-01-16 11:13:26.128872+00'),
    ('Altınok Group Gayrimenkul', timestamptz '2027-01-17 18:45:31.268069+00'),
    ('NORA EMLAK & GAYRİMENKUL', timestamptz '2027-01-18 06:48:16.385007+00')
  ) as v(ad, eski)
 where o.name = v.ad and o.plan_until = timestamptz '2027-06-17 23:59:59+03';
-- (Diğer 10 ofis zaten 17 Haziran 2027'deydi; onların geri alması GERI-ALMA-ucretsiz-donem.sql'de.)

-- 2) Ofis açma: yeni ofisler yine 30 gün Premium.
create or replace function public.create_office(p_name text, p_member_name text)
 returns public.offices language plpgsql security definer set search_path to ''
as $function$
declare o public.offices;
begin
  if auth.uid() is null then raise exception 'Giriş yapılmamış'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'Zaten bir ofise üyesiniz'; end if;
  insert into public.offices (name, created_by, plan, plan_until)
    values (coalesce(nullif(trim(p_name), ''), 'Emlak Ofisi'), auth.uid(), 'premium', now() + interval '30 days')
    returning * into o;
  insert into public.members (office_id, user_id, name, role) values (o.id, auth.uid(), coalesce(trim(p_member_name), ''), 'owner');
  return o;
end $function$;
