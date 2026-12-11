-- Görev atama: bir görevi ofisteki bir danışmana atamak için.
-- Görevler zaten ofis içinde herkese açık (office_rows kuralı); yeni erişim kuralı gerekmez.
-- Danışman ofisten çıkarılırsa ya da hesabını silerse atama kendiliğinden boşalır.
alter table public.tasks
  add column if not exists assigned_to uuid references public.members(user_id) on delete set null;

create index if not exists tasks_assigned_to_idx on public.tasks (assigned_to);
