-- 11.12.2026'da onayla canlıya uygulandı (client_notes_history).
-- Müşteriye görüşme notu geçmişi: her not { id, date, kind, text, by }. En çok 200 not.
-- Mevcut kayıtlara dokunmaz, hiçbir şey silmez; eski "note" alanı genel not olarak kalır.
alter table public.clients
  add column if not exists notes jsonb not null default '[]'::jsonb
  constraint clients_notes_array check (case when jsonb_typeof(notes) = 'array' then jsonb_array_length(notes) <= 200 else false end);
