-- Dating 108 — имя и полная дата рождения в анкете (выполнено в Supabase 09.12.2026).
-- Нужны для продолжения с другого устройства, «Карты личности» и показа возраста/знака зодиака при совпадении.
-- Доступ прежний: RLS «только своя строка».
alter table public.profiles
  add column if not exists name text check (char_length(name) <= 60),
  add column if not exists birth_date date;

-- Шаг, на котором участник остановился (для продолжения с другого устройства). Выполнено 09.12.2026.
alter table public.profiles
  add column if not exists progress_step text check (char_length(progress_step) <= 40);
