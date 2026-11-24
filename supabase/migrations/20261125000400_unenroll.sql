-- Risse — let a student unenroll from a module.
--
-- Resets the signed-in student's data for that one module: completed lessons,
-- the enrollment (progress + resume point) and the star it earned in Your
-- Space. Favorites are kept. Only ever touches the caller's own rows.

create function public.unenroll_module(p_module text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'must be signed in';
  end if;

  -- Completed lessons first: their delete trigger re-syncs the enrollment,
  -- so the enrollment row is removed after them.
  delete from public.lesson_progress lp
   using public.module_lessons l
   where lp.lesson_id = l.id and l.module_id = p_module and lp.user_id = uid;

  delete from public.enrollments where user_id = uid and module_id = p_module;
  delete from public.user_stars  where user_id = uid and module_id = p_module;
end;
$$;

revoke execute on function public.unenroll_module(text) from public, anon;
grant execute on function public.unenroll_module(text) to authenticated;
