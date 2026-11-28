-- A null lesson_id is an activity that unlocks after module completion.
alter table public.module_lessons
  add constraint module_lessons_id_module_unique unique (id, module_id);

create table public.module_plugins (
  id uuid primary key default gen_random_uuid(),
  module_id text not null references public.modules(id) on delete cascade,
  lesson_id uuid,
  plugin_key text not null check (plugin_key in ('scribby-do')),
  guide text not null default '' check (char_length(guide) <= 4000),
  foreign key (lesson_id, module_id) references public.module_lessons(id, module_id) on delete cascade,
  unique nulls not distinct (module_id, plugin_key, lesson_id)
);

alter table public.module_plugins enable row level security;
revoke all on public.module_plugins from anon, authenticated;
grant select, insert, delete on public.module_plugins to authenticated;
grant update (guide) on public.module_plugins to authenticated;

create policy "authors manage module plugins" on public.module_plugins
  for all to authenticated
  using (public.is_mentor() and public.owns_module(module_id))
  with check (public.is_mentor() and public.owns_module(module_id));

create policy "students read unlocked module plugins" on public.module_plugins
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'student'
    )
    and exists (
      select 1 from public.modules
      where id = module_plugins.module_id and status = 'published'
    )
    and (
      (
        lesson_id is null
        and exists (
          select 1 from public.module_lessons l where l.module_id = module_plugins.module_id
        )
        and not exists (
          select 1 from public.module_lessons l
          where l.module_id = module_plugins.module_id
            and not exists (
              select 1 from public.lesson_progress lp
              where lp.lesson_id = l.id and lp.user_id = (select auth.uid())
            )
        )
      )
      or (
        lesson_id is not null
        and (
          exists (
            select 1 from public.lesson_progress lp
            where lp.lesson_id = module_plugins.lesson_id and lp.user_id = (select auth.uid())
          )
          or not exists (
            select 1 from public.lesson_prerequisites p
            where p.lesson_id = module_plugins.lesson_id
              and not exists (
                select 1 from public.lesson_progress lp
                where lp.lesson_id = p.requires_id and lp.user_id = (select auth.uid())
              )
          )
        )
      )
    )
  );
