create table public.log_tutor_turns (
  id uuid primary key,
  log_id uuid not null references public.logs (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 4000),
  answer text not null check (char_length(answer) between 1 and 14000),
  attachment_name text,
  attachment_text text,
  created_at timestamptz not null default now(),
  check ((attachment_name is null and attachment_text is null) or
         (attachment_name is not null and attachment_text is not null
          and char_length(attachment_name) between 1 and 255
          and char_length(attachment_text) between 1 and 10000))
);

create index log_tutor_turns_log_idx on public.log_tutor_turns (log_id, created_at, id);
alter table public.log_tutor_turns enable row level security;
revoke all on public.log_tutor_turns from anon, authenticated;
grant select, insert on public.log_tutor_turns to authenticated;

create policy "owner reads tutor turns" on public.log_tutor_turns for select to authenticated
  using (exists (select 1 from public.logs where id = log_id and user_id = (select auth.uid())));
create policy "owner adds tutor turns" on public.log_tutor_turns for insert to authenticated
  with check (exists (select 1 from public.logs where id = log_id and user_id = (select auth.uid())));

-- Search the same curriculum the student can open. The caller's RLS applies to
-- every table, and prerequisite completion is checked before returning text.
create function public.tutor_curriculum(p_lesson uuid, p_query text)
returns table (module_id text, module_title text, lesson_title text, lesson_text text,
               completed_steps int, total_steps int)
language sql stable security invoker set search_path = ''
as $$
  with keywords as (
    select nullif(replace(plainto_tsquery('english', left(p_query, 500))::text, ' & ', ' | '), '')::tsquery as query
  ),
  lessons as (
    select l.id, l.module_id, l.title, m.title as module_title, m.step_count,
           coalesce(e.completed_steps, 0) as completed,
           coalesce((
             select string_agg(text_node #>> '{}', ' ')
             from jsonb_path_query(l.content, 'strict $.** ? (exists(@.text)).text') as nodes(text_node)
           ), '') as body
    from public.module_lessons l
    join public.modules m on m.id = l.module_id
    left join public.enrollments e on e.module_id = m.id and e.user_id = (select auth.uid())
    where m.status = 'published'
      and (p_lesson is null or l.id = p_lesson)
      and not exists (
        select 1
        from public.lesson_prerequisites p
        where p.lesson_id = l.id and not exists (
          select 1 from public.lesson_progress lp
          where lp.lesson_id = p.requires_id and lp.user_id = (select auth.uid())
        )
      )
  )
  select l.module_id, l.module_title, l.title, left(l.body, 4000), l.completed, l.step_count
  from lessons l cross join keywords k
  cross join lateral (
    select setweight(to_tsvector('english', l.title || ' ' || l.module_title), 'A')
        || to_tsvector('english', l.body) as document
  ) search
  where p_lesson is not null or search.document @@ k.query
  order by ts_rank(search.document, k.query) desc nulls last, l.id
  limit 3;
$$;

revoke execute on function public.tutor_curriculum(uuid, text) from public, anon;
grant execute on function public.tutor_curriculum(uuid, text) to authenticated;
