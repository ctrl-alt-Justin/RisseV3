-- Study timer (mentor insights only; never shown to students).
-- Time counts only while the page is visible and the student has been active
-- in the last 2 minutes (see src/lib/useActiveTicker.ts).

-- 1. Time spent on each progression question, saved with the answer.
alter table public.recall_responses
  add column if not exists time_ms integer check (time_ms is null or time_ms >= 0);

-- 2. Active time on each lesson page, accumulated across visits.
create table if not exists public.lesson_time (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  lesson_id  uuid not null references public.module_lessons (id) on delete cascade,
  seconds    integer not null default 0 check (seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

alter table public.lesson_time enable row level security;
create policy "own rows read" on public.lesson_time for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mentor reads students" on public.lesson_time for select to authenticated
  using (public.teaches_student(user_id));
grant select on public.lesson_time to authenticated;

-- Students add time only through this function: one flush is at most 5 minutes,
-- so a buggy or tampered client can't write hours in one go.
create or replace function public.add_lesson_time(p_lesson uuid, p_seconds integer)
returns void
language sql
security definer set search_path = ''
as $$
  insert into public.lesson_time (user_id, lesson_id, seconds)
  values (auth.uid(), p_lesson, least(greatest(p_seconds, 0), 300))
  on conflict (user_id, lesson_id)
  do update set seconds = public.lesson_time.seconds + excluded.seconds, updated_at = now();
$$;
revoke all on function public.add_lesson_time(uuid, integer) from public, anon;
grant execute on function public.add_lesson_time(uuid, integer) to authenticated;
