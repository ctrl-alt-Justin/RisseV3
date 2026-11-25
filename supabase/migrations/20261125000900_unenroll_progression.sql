-- Risse — unenrolling also resets the module's progression ladder.
--
-- Same as 20261125000400_unenroll.sql, plus the student's Recall / Application
-- answers for the module, so its scores, unlocked stages and star colour/size
-- all start over. Favorites are kept. Only ever touches the caller's own rows.

create or replace function public.unenroll_module(p_module text)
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

  delete from public.enrollments      where user_id = uid and module_id = p_module;
  delete from public.user_stars       where user_id = uid and module_id = p_module;
  delete from public.recall_responses where user_id = uid and module_id = p_module;
end;
$$;

revoke execute on function public.unenroll_module(text) from public, anon;
grant execute on function public.unenroll_module(text) to authenticated;
