-- Her yeni ofis kurulduğu anda 30 gün Premium olur (Salih, 2026-12-15). Süre dolunca office_is_premium() kendiliğinden ücretsize döner.
-- Canlıya 2026-12-15'te uygulandı. Var olan ofislere dokunmaz.
CREATE OR REPLACE FUNCTION public.create_office(p_name text, p_member_name text)
 RETURNS public.offices
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
