-- Risse — initial schema
-- Run in the Supabase SQL editor (or `supabase db push`).
--
-- Catalog tables (modules, badges, concepts) are shared and read-only for
-- signed-in users. Everything else is per-student and protected by RLS so a
-- user can only see and change their own rows.

-- ───────────────────────────── Types ─────────────────────────────
create type public.module_level as enum ('Beginner', 'Intermediate', 'Advanced');
create type public.concept_status as enum ('learning', 'mastered');

-- ─────────────────────────── Profiles ────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  school      text not null default '',
  grade       text not null default '',
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Create a profile row automatically when someone signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.user_skills (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  skill       text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, skill)
);

-- ──────────────────────── Projects & logs ────────────────────────
create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  description text,
  tags        text[] not null default '{}',
  cover_url   text,
  featured    boolean not null default false,  -- shown in "Featured Projects" / "Project Showcase"
  created_at  timestamptz not null default now()
);
create index projects_user_idx on public.projects (user_id, created_at desc);

create table public.logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  project_id  uuid references public.projects (id) on delete set null,
  title       text not null check (length(trim(title)) > 0),
  question    text not null default '',
  created_at  timestamptz not null default now()
);
create index logs_user_idx on public.logs (user_id, created_at desc);
create index logs_project_idx on public.logs (project_id);

-- A log may only be attached to one of the same user's projects.
create function public.check_log_project_owner()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.project_id is not null and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.user_id = new.user_id
  ) then
    raise exception 'project does not belong to this user';
  end if;
  return new;
end;
$$;

create trigger logs_project_owner
  before insert or update of project_id, user_id on public.logs
  for each row execute function public.check_log_project_owner();

-- ───────────────────────── Badges (catalog) ──────────────────────
create table public.badges (
  id          text primary key,              -- slug, e.g. 'motion-builder'
  name        text not null,
  image_url   text
);

create table public.user_badges (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  badge_id    text not null references public.badges (id) on delete cascade,
  earned_at   timestamptz not null default now(),
  primary key (user_id, badge_id)
);

-- ──────────────────────── Modules (catalog) ──────────────────────
create table public.modules (
  id          text primary key,              -- slug
  title       text not null,
  level       public.module_level not null,
  topic       text not null default '',      -- e.g. "Inputs, Output, and Signals"
  skills      text not null default '',      -- "Skills Acquired" summary
  step_count  int not null check (step_count > 0),
  badge_id    text references public.badges (id) on delete set null,
  sort_order  int not null default 0
);

create table public.enrollments (
  user_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  module_id       text not null references public.modules (id) on delete cascade,
  completed_steps int not null default 0 check (completed_steps >= 0),
  enrolled_at     timestamptz not null default now(),
  completed_at    timestamptz,
  primary key (user_id, module_id)
);

-- Keep completed_steps within the module's step count.
create function public.check_enrollment_progress()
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
  new.completed_at := case when new.completed_steps = total then coalesce(new.completed_at, now()) else null end;
  return new;
end;
$$;

create trigger enrollments_progress
  before insert or update of completed_steps on public.enrollments
  for each row execute function public.check_enrollment_progress();

create table public.module_favorites (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  module_id   text not null references public.modules (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, module_id)
);

-- ─────────────────────── Concepts (Home stars) ───────────────────
-- Position is in the 1920×1080 Figma frame. `style` picks the star artwork.
create table public.concepts (
  id          text primary key,              -- slug
  name        text not null,
  x           real not null,
  y           real not null,
  label_y     real not null,
  style       text not null check (style in ('rg-sm', 'rg-lg', 'ms-sm', 'bms-sm', 'bms-lg', 'plain-a', 'plain-b')),
  sort_order  int not null default 0
);

create table public.user_concepts (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  concept_id  text not null references public.concepts (id) on delete cascade,
  status      public.concept_status not null default 'learning',
  updated_at  timestamptz not null default now(),
  primary key (user_id, concept_id)
);

-- ───────────────────────── updated_at helper ─────────────────────
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger user_concepts_touch before update on public.user_concepts
  for each row execute function public.touch_updated_at();

-- ─────────────────────────── Row Level Security ──────────────────
alter table public.profiles         enable row level security;
alter table public.user_skills      enable row level security;
alter table public.projects         enable row level security;
alter table public.logs             enable row level security;
alter table public.badges           enable row level security;
alter table public.user_badges      enable row level security;
alter table public.modules          enable row level security;
alter table public.enrollments      enable row level security;
alter table public.module_favorites enable row level security;
alter table public.concepts         enable row level security;
alter table public.user_concepts    enable row level security;

-- Catalogs: readable by any signed-in user; no client writes.
create policy "catalog read" on public.badges   for select to authenticated using (true);
create policy "catalog read" on public.modules  for select to authenticated using (true);
create policy "catalog read" on public.concepts for select to authenticated using (true);

-- Own profile: read + update (insert happens via the signup trigger).
create policy "own profile read"   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Per-user tables: full CRUD on own rows only.
create policy "own rows" on public.user_skills      for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.projects         for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.logs             for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.enrollments      for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.module_favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Badges and concept mastery are earned, not self-awarded: read-only for students.
create policy "own rows read" on public.user_badges   for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows read" on public.user_concepts for select to authenticated using (user_id = (select auth.uid()));
