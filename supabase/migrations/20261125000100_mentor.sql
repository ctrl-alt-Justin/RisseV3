-- Risse — mentor view: roles, authored modules with lesson nodes &
-- prerequisites, classes with students and assigned modules, lesson progress.
--
-- Make someone a mentor (run in the SQL editor; students can't change roles):
--   update public.profiles set role = 'mentor' where email = 'teacher@example.com';

-- ───────────────────────────── Roles ─────────────────────────────
create type public.user_role as enum ('student', 'mentor');

alter table public.profiles
  add column role  public.user_role not null default 'student',
  add column email text not null default '';

update public.profiles p set email = coalesce(u.email, '') from auth.users u where u.id = p.id;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, '')
  );
  return new;
end;
$$;

-- Students may edit their name/school/grade/avatar, never their role or email.
revoke update on public.profiles from authenticated;
grant update (full_name, school, grade, avatar_url) on public.profiles to authenticated;

create function public.is_mentor()
returns boolean
language sql stable
security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'mentor') $$;

-- ──────────────────────────── Classes ────────────────────────────
create table public.classes (
  id          uuid primary key default gen_random_uuid(),
  mentor_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  description text not null default '',
  created_at  timestamptz not null default now()
);
create index classes_mentor_idx on public.classes (mentor_id, created_at desc);

create table public.class_members (
  class_id    uuid not null references public.classes (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  added_at    timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index class_members_student_idx on public.class_members (student_id);

-- RLS helpers (SECURITY DEFINER so policies don't recurse into each other).
create function public.is_class_mentor(p_class uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$ select exists (select 1 from public.classes where id = p_class and mentor_id = auth.uid()) $$;

create function public.is_class_member(p_class uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$ select exists (select 1 from public.class_members where class_id = p_class and student_id = auth.uid()) $$;

/** True when the signed-in mentor teaches a class that `p_student` is in. */
create function public.teaches_student(p_student uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.class_members m
    join public.classes c on c.id = m.class_id
    where m.student_id = p_student and c.mentor_id = auth.uid()
  )
$$;

-- ─────────────────────── Authored modules ────────────────────────
alter table public.modules
  add column created_by  uuid references public.profiles (id) on delete cascade,
  add column status      text not null default 'draft' check (status in ('draft', 'published')),
  add column description jsonb,
  add column updated_at  timestamptz not null default now(),
  alter column id set default gen_random_uuid()::text,
  alter column created_by set default auth.uid(),
  alter column level set default 'Beginner',
  alter column title set default 'Untitled module',
  alter column step_count set default 0,
  drop constraint modules_step_count_check,
  add constraint modules_step_count_check check (step_count >= 0);

-- The original catalog is live for everyone.
update public.modules set status = 'published' where created_by is null;

create trigger modules_touch before update on public.modules
  for each row execute function public.touch_updated_at();

create table public.class_modules (
  class_id    uuid not null references public.classes (id) on delete cascade,
  module_id   text not null references public.modules (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (class_id, module_id)
);
create index class_modules_module_idx on public.class_modules (module_id);

/** Can the signed-in user see this module? */
create function public.can_view_module(p_module text)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.modules m
    where m.id = p_module
      and (
        m.created_by = auth.uid()
        or (m.status = 'published' and (
              m.created_by is null
              or public.is_mentor()
              or exists (
                select 1 from public.class_modules cm
                join public.class_members mem on mem.class_id = cm.class_id
                where cm.module_id = m.id and mem.student_id = auth.uid()
              )
           ))
      )
  )
$$;

/** Is this module assigned to a class the signed-in student belongs to? */
create function public.module_assigned_to_me(p_module text)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.class_modules cm
    join public.class_members mem on mem.class_id = cm.class_id
    where cm.module_id = p_module and mem.student_id = auth.uid()
  )
$$;

create function public.owns_module(p_module text)
returns boolean
language sql stable
security definer set search_path = ''
as $$ select exists (select 1 from public.modules where id = p_module and created_by = auth.uid()) $$;

-- ─────────────────────── Lessons (nodes) ─────────────────────────
create table public.module_lessons (
  id          uuid primary key default gen_random_uuid(),
  module_id   text not null references public.modules (id) on delete cascade,
  title       text not null default 'New lesson',
  content     jsonb,                          -- TipTap document
  x           real not null default 0,        -- position on the lesson map
  y           real not null default 0,
  position    int not null default 0,         -- reading order
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index module_lessons_module_idx on public.module_lessons (module_id, position);

create trigger module_lessons_touch before update on public.module_lessons
  for each row execute function public.touch_updated_at();

-- Keep modules.step_count equal to the number of lessons (for authored modules).
create function public.sync_step_count()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  mid text := coalesce(new.module_id, old.module_id);
begin
  update public.modules
     set step_count = (select count(*) from public.module_lessons where module_id = mid)
   where id = mid;
  return null;
end;
$$;

create trigger module_lessons_count
  after insert or delete on public.module_lessons
  for each row execute function public.sync_step_count();

create table public.lesson_prerequisites (
  lesson_id   uuid not null references public.module_lessons (id) on delete cascade,
  requires_id uuid not null references public.module_lessons (id) on delete cascade,
  primary key (lesson_id, requires_id),
  check (lesson_id <> requires_id)
);
create index lesson_prerequisites_requires_idx on public.lesson_prerequisites (requires_id);

-- Prerequisites must stay inside one module and must not form a loop.
create function public.check_prerequisite()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if (select module_id from public.module_lessons where id = new.lesson_id)
     is distinct from (select module_id from public.module_lessons where id = new.requires_id) then
    raise exception 'prerequisites must be lessons in the same module';
  end if;

  if exists (
    with recursive chain(id) as (
      select requires_id from public.lesson_prerequisites where lesson_id = new.requires_id
      union
      select p.requires_id from public.lesson_prerequisites p join chain on p.lesson_id = chain.id
    )
    select 1 from chain where id = new.lesson_id
  ) or new.requires_id = new.lesson_id then
    raise exception 'that prerequisite would create a loop';
  end if;
  return new;
end;
$$;

create trigger lesson_prerequisites_check
  before insert or update on public.lesson_prerequisites
  for each row execute function public.check_prerequisite();

-- ─────────────────────── Lesson progress ─────────────────────────
create table public.lesson_progress (
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  lesson_id    uuid not null references public.module_lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- A lesson can only be completed once all its prerequisites are.
create function public.check_lesson_unlocked()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.lesson_prerequisites p
    where p.lesson_id = new.lesson_id
      and not exists (
        select 1 from public.lesson_progress lp where lp.user_id = new.user_id and lp.lesson_id = p.requires_id
      )
  ) then
    raise exception 'finish the prerequisite lessons first';
  end if;
  return new;
end;
$$;

create trigger lesson_progress_unlocked
  before insert on public.lesson_progress
  for each row execute function public.check_lesson_unlocked();

-- Mirror completed lessons into enrollments.completed_steps (enrolling if needed).
create function public.sync_enrollment_progress()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  uid uuid := coalesce(new.user_id, old.user_id);
  mid text := (select module_id from public.module_lessons where id = coalesce(new.lesson_id, old.lesson_id));
  done int;
begin
  if mid is null then return null; end if;
  select count(*) into done
    from public.lesson_progress lp join public.module_lessons l on l.id = lp.lesson_id
   where lp.user_id = uid and l.module_id = mid;
  insert into public.enrollments (user_id, module_id, completed_steps)
  values (uid, mid, done)
  on conflict (user_id, module_id) do update set completed_steps = excluded.completed_steps;
  return null;
end;
$$;

create trigger lesson_progress_sync
  after insert or delete on public.lesson_progress
  for each row execute function public.sync_enrollment_progress();

-- ─────────────── Add a student to a class by email ───────────────
create function public.add_student_by_email(p_class uuid, p_email text)
returns public.profiles
language plpgsql
security definer set search_path = ''
as $$
declare
  student public.profiles;
begin
  if not public.is_class_mentor(p_class) then
    raise exception 'only this class''s mentor can add students';
  end if;
  select * into student from public.profiles
   where lower(email) = lower(trim(p_email)) and role = 'student';
  if student.id is null then
    raise exception 'no student account uses %', trim(p_email);
  end if;
  insert into public.class_members (class_id, student_id) values (p_class, student.id)
  on conflict do nothing;
  return student;
end;
$$;

-- ─────────────────────────── RLS ─────────────────────────────────
alter table public.classes              enable row level security;
alter table public.class_members        enable row level security;
alter table public.class_modules        enable row level security;
alter table public.module_lessons       enable row level security;
alter table public.lesson_prerequisites enable row level security;
alter table public.lesson_progress      enable row level security;

-- Modules: visibility via can_view_module; mentors author their own.
drop policy "catalog read" on public.modules;
-- Checks the row's own columns (not a lookup by id), so INSERT … RETURNING works
-- for a module that is still being created.
create policy "visible modules" on public.modules for select to authenticated
  using (
    created_by = (select auth.uid())
    or (status = 'published' and (
          created_by is null
          or public.is_mentor()
          or public.module_assigned_to_me(id)
       ))
  );
create policy "mentors create" on public.modules for insert to authenticated
  with check (public.is_mentor() and created_by = (select auth.uid()));
create policy "authors edit" on public.modules for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "authors delete" on public.modules for delete to authenticated
  using (created_by = (select auth.uid()));

-- Students can only enroll in modules they can see.
drop policy "own rows" on public.enrollments;
create policy "own rows" on public.enrollments for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_view_module(module_id));

-- Lessons & prerequisites: readable with the module, editable by its author.
create policy "read with module" on public.module_lessons for select to authenticated
  using (public.can_view_module(module_id));
create policy "author writes" on public.module_lessons for all to authenticated
  using (public.owns_module(module_id)) with check (public.owns_module(module_id));

create policy "read with module" on public.lesson_prerequisites for select to authenticated
  using (exists (select 1 from public.module_lessons l where l.id = lesson_id));
create policy "author writes" on public.lesson_prerequisites for all to authenticated
  using (exists (select 1 from public.module_lessons l where l.id = lesson_id and public.owns_module(l.module_id)))
  with check (exists (select 1 from public.module_lessons l where l.id = lesson_id and public.owns_module(l.module_id)));

-- Classes: mentors manage their own; students see the classes they're in.
create policy "mentor manages" on public.classes for all to authenticated
  using (mentor_id = (select auth.uid()))
  with check (mentor_id = (select auth.uid()) and public.is_mentor());
create policy "members read" on public.classes for select to authenticated
  using (public.is_class_member(id));

create policy "mentor manages" on public.class_members for all to authenticated
  using (public.is_class_mentor(class_id)) with check (public.is_class_mentor(class_id));
create policy "student reads own" on public.class_members for select to authenticated
  using (student_id = (select auth.uid()));

create policy "mentor manages" on public.class_modules for all to authenticated
  using (public.is_class_mentor(class_id))
  with check (public.is_class_mentor(class_id) and public.can_view_module(module_id));
create policy "members read" on public.class_modules for select to authenticated
  using (public.is_class_member(class_id));

-- Lesson progress: students own theirs; mentors can read their students'.
create policy "own rows" on public.lesson_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "mentor reads students" on public.lesson_progress for select to authenticated
  using (public.teaches_student(user_id));

-- Mentors can read their students' profiles and enrollments.
create policy "mentor reads students" on public.profiles for select to authenticated
  using (public.teaches_student(id));
create policy "mentor reads students" on public.enrollments for select to authenticated
  using (public.teaches_student(user_id));

-- ─────────────────────────── Grants ──────────────────────────────
grant insert, update, delete on public.modules to authenticated;
grant select, insert, update, delete on
  public.classes, public.class_members, public.class_modules,
  public.module_lessons, public.lesson_prerequisites
to authenticated;
grant select, insert, delete on public.lesson_progress to authenticated;

revoke execute on function public.add_student_by_email(uuid, text) from public, anon;
grant execute on function public.add_student_by_email(uuid, text) to authenticated;
