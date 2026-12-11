-- Hesabı silme (App Store, uygulama içinde hesap silmeyi şart koşar).
-- 11 Aralık 2026: Salih onayladı, canlı veritabanına account_delete_function adıyla uygulandı.
-- Uygulamadaki "Hesabı sil" düğmesi bu fonksiyonu çağırır (supabase.rpc('delete_account')).
-- Ofis sahibi ayrılırken ofiste başka danışman varsa sahiplik en eski üyeye geçer;
-- tek kişiyse ofis ve tüm kayıtları silinir (tablolar ofise ON DELETE CASCADE bağlı).
-- Kişinin eklediği kayıtlar ofiste kalır (created_by alanları ON DELETE SET NULL).
-- Yalnızca yeni bir fonksiyon ekler; tablo ya da kayıt değiştirmez.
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

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
