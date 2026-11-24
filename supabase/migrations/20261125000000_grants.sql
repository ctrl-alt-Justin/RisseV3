-- Risse — table privileges for the API roles.
--
-- Newer Supabase projects don't automatically grant access on new tables to
-- the `authenticated` role, which shows up in the app as
-- "permission denied for table …". These grants give the minimum each table
-- needs; Row Level Security (in the init migration) still limits *which rows*
-- a student can touch. Signed-out visitors (`anon`) get nothing.

grant usage on schema public to authenticated;

-- Shared catalog: read-only
grant select on public.modules, public.badges, public.concepts to authenticated;

-- Own profile: read + edit (rows are created by the signup trigger)
grant select, update on public.profiles to authenticated;

-- Student-owned content: full CRUD (RLS restricts to own rows)
grant select, insert, update, delete on
  public.projects,
  public.logs,
  public.enrollments,
  public.module_favorites,
  public.user_skills
to authenticated;

-- Earned items: read-only for students
grant select on public.user_badges, public.user_concepts to authenticated;

-- Demo data helper (already granted in its migration; repeated so this file is self-contained)
grant execute on function public.load_demo_data() to authenticated;
