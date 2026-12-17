-- Değişiklik geçmişini kaldırır (20261219_degisiklik_gecmisi.sql'in tersi).
-- İlan ve müşteri tablolarına ve verilerine dokunmaz; yalnızca tetikleyicileri, işlevi ve geçmiş tablosunu siler.
-- DİKKAT: change_log'daki tüm geçmiş kayıtları da silinir.
drop trigger if exists field_history on public.listings;
drop trigger if exists field_history on public.clients;
drop function if exists public.log_field_changes();
drop table if exists public.change_log;
