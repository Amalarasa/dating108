-- =====================================================================
-- Dating 108 — база данных, этап 1: анкета и счётчик «навстречу вам»
-- Выполнить один раз в Supabase: SQL Editor → New query → вставить → Run
-- =====================================================================

-- Анкета участника. Одна строка на участника; id = id пользователя Supabase Auth
-- (на этом этапе — анонимный вход, позже к нему привяжется номер телефона).
-- Храним только то, что нужно для подсчёта совпадений (минимизация данных по GDPR).
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  gender      text not null check (gender in ('m', 'f')),
  birth_year  int  not null check (birth_year between 1900 and 2100),
  intent      text not null check (intent in ('free', 'allies', 'parity', 'care', 'family')),
  intent2     text          check (intent2 in ('free', 'allies', 'parity', 'care', 'family')),
  care_role   text          check (care_role in ('give', 'receive')),
  lang        text,
  consent_at  timestamptz not null,
  completed   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint intents_differ   check (intent2 is null or intent2 <> intent),
  constraint care_needs_role  check ((intent = 'care' or intent2 = 'care') = (care_role is not null))
);

-- Защита: каждый видит и меняет только свою анкету.
alter table public.profiles enable row level security;

-- Доступ через API выдаём явно и только вошедшим пользователям (anon — без доступа).
revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;

drop policy if exists "own profile: read"   on public.profiles;
drop policy if exists "own profile: insert" on public.profiles;
drop policy if exists "own profile: update" on public.profiles;
drop policy if exists "own profile: delete" on public.profiles;

create policy "own profile: read"   on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile: insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile: update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "own profile: delete" on public.profiles for delete to authenticated using (id = auth.uid());

-- Время последнего изменения
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Счётчик «Навстречу вам идут N человек».
-- Возвращает ТОЛЬКО число — ни одной чужой анкеты.
-- Совпадение (этап 1):
--   • противоположный пол;
--   • анкета завершена;
--   • есть хотя бы одно общее направление (основное или дополнительное — любое с любым);
--   • если общее направление — «Союз покровительства и заботы», роли должны быть противоположными.
-- Каждый человек считается один раз, даже если совпал по двум направлениям.
-- ---------------------------------------------------------------------
create or replace function public.count_matches() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int
  from public.profiles me
  join public.profiles p
    on p.id <> me.id
   and p.completed
   and p.gender <> me.gender
  where me.id = auth.uid()
    and exists (
      select 1
      from unnest(array[me.intent, me.intent2]) as d(dir)
      where d.dir is not null
        and (d.dir = p.intent or d.dir = p.intent2)
        and (d.dir <> 'care' or (me.care_role is not null and p.care_role is not null and p.care_role <> me.care_role))
    );
$$;

revoke all on function public.count_matches() from public, anon;
grant execute on function public.count_matches() to authenticated;
