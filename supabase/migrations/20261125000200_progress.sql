-- Risse — persistent learning progress and earned stars.
--
-- • Students resume where they left off (enrollments.last_lesson_id).
-- • Finishing every lesson in a module completes it and awards ONE star for
--   the student's "Your Space". Stars are permanent: they keep their position
--   and are never taken away, even if a mentor later adds more lessons.
-- • A module with no lessons can never count as complete.

-- ─────────────────────────── Resume point ──────────────────────────
alter table public.enrollments
  add column last_lesson_id uuid references public.module_lessons (id) on delete set null,
  add column last_opened_at timestamptz;

-- Completion needs at least one step; an empty module never completes.
create or replace function public.check_enrollment_progress()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  total int;
begin
  select step_count into total from public.modules where id = new.module_id;
  if new.completed_steps > total then
    raise exception 'completed_steps (%) exceeds step_count (%)', new.completed_steps, total;
  end if;
  new.completed_at := case
    when total > 0 and new.completed_steps = total then coalesce(new.completed_at, now())
    else null
  end;
  return new;
end;
$$;

-- ───────────────────────────── Stars ───────────────────────────────
-- One star per completed module, placed once in the Your Space frame
-- (1920×1080 design coordinates) and never moved.
create table public.user_stars (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  module_id  text not null references public.modules (id) on delete cascade,
  x          real not null,
  y          real not null,
  earned_at  timestamptz not null default now(),
  primary key (user_id, module_id)
);
create index user_stars_user_idx on public.user_stars (user_id, earned_at);

/** Golden-angle spiral around the middle of the sky, so each new star lands in open space. */
create function public.next_star_position(p_user uuid, out x real, out y real)
language plpgsql stable
security definer set search_path = ''
as $$
declare
  n int;
  angle double precision;
  radius double precision;
begin
  select count(*) into n from public.user_stars where user_id = p_user;
  angle := n * 2.399963;             -- golden angle (radians)
  radius := 150 * sqrt(n);
  x := greatest(460, least(1600, 1030 + radius * 1.7 * cos(angle)));
  y := greatest(190, least(780, 470 + radius * sin(angle)));
end;
$$;

create function public.award_star()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  pos record;
begin
  if new.completed_at is not null and (tg_op = 'INSERT' or old.completed_at is null) then
    select * into pos from public.next_star_position(new.user_id);
    insert into public.user_stars (user_id, module_id, x, y)
    values (new.user_id, new.module_id, pos.x, pos.y)
    on conflict do nothing;
  end if;
  return null;
end;
$$;

-- Fires on any update: completed_at is set by a BEFORE trigger, which
-- `UPDATE OF completed_at` would not notice.
create trigger enrollments_award_star
  after insert or update on public.enrollments
  for each row execute function public.award_star();

alter table public.user_stars enable row level security;
-- Stars are earned, never self-made: read-only for students; mentors may view their students'.
create policy "own stars" on public.user_stars for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mentor reads students" on public.user_stars for select to authenticated
  using (public.teaches_student(user_id));
grant select on public.user_stars to authenticated;

-- ───────────────────────────── Badges ──────────────────────────────
alter table public.badges add column description text not null default '';

insert into public.badges (id, name, description) values
  ('robotics-explorer', 'Robotics Explorer',
   'For recognizing the learner''s ability to identify the fundamentals of robotics')
on conflict (id) do nothing;

update public.modules set badge_id = 'robotics-explorer'
 where id = 'intro-robotics' and badge_id is null;

-- ─────────────── Progress can only come from real lessons ──────────
-- Students may enroll and record where they are, but never write
-- completed_steps directly (that would let them claim stars). Progress is
-- derived from lesson_progress, whose prerequisites are enforced.
revoke insert, update on public.enrollments from authenticated;
grant insert (user_id, module_id, last_lesson_id, last_opened_at) on public.enrollments to authenticated;
grant update (last_lesson_id, last_opened_at) on public.enrollments to authenticated;
