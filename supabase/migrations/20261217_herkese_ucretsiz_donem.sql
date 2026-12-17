-- Herkese ücretsiz dönem (Salih, 2026-12-17: "Herşey açık olsun", "6 ay"): 17 Haziran 2027 23:59 (İstanbul) bitene kadar
-- her ofis Premium sayılır. Sınırlar (20 portföy, 50 müşteri), davet koduyla ekip ve ofis ağı bu sürede herkese açık.
-- Tablo ya da sütun değişmez; yalnızca office_is_premium() gövdesi değişir. Uygulamadaki FREE_UNTIL (src/config.ts) ile aynı tarih.
-- Süre uzarsa iki yerde aynı tarih değiştirilir. Dönem bitince ofisler eski kurala döner (kendi plan / plan_until).
-- Canlıya uygulandı: 17 Aralık 2026 (Salih "Kuralı değiştir"). Geri almak için eski gövde: plan = premium ve plan_until kuralı tek başına.
create or replace function public.office_is_premium(p_office uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select now() <= timestamptz '2027-06-17 23:59:59+03'
    or coalesce((select plan = 'premium' and (plan_until is null or plan_until > now()) from public.offices where id = p_office), false)
$$;

revoke all on function public.office_is_premium(uuid) from public, anon, authenticated;
