-- Risse — module topics (several per module), links between modules, and
-- images uploaded into lesson/module content.

-- ───────────────────────── Topics ─────────────────────────
-- `topics` is the list a mentor picks from; `topic` stays as its display text
-- (joined with " · ") so existing screens keep working.
alter table public.modules add column topics text[] not null default '{}';
update public.modules set topics = array[topic] where topic <> '' and topics = '{}';

-- ───────────────────── Links between modules ─────────────────────
-- kind = 'prerequisite': `module_id` requires finishing `other_id` first (solid line).
-- kind = 'related':      the two modules cover related ground (broken line).
create table public.module_relations (
  module_id  text not null references public.modules (id) on delete cascade,
  other_id   text not null references public.modules (id) on delete cascade,
  kind       text not null check (kind in ('prerequisite', 'related')),
  created_at timestamptz not null default now(),
  primary key (module_id, other_id),
  check (module_id <> other_id)
);
create index module_relations_other_idx on public.module_relations (other_id);

-- One link per pair of modules, and prerequisites must not form a loop.
create function public.check_module_relation()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.module_relations
    where module_id = new.other_id and other_id = new.module_id
  ) then
    raise exception 'those modules are already linked';
  end if;

  if new.kind = 'prerequisite' and exists (
    with recursive chain(id) as (
      select other_id from public.module_relations where module_id = new.other_id and kind = 'prerequisite'
      union
      select r.other_id from public.module_relations r join chain on r.module_id = chain.id
       where r.kind = 'prerequisite'
    )
    select 1 from chain where id = new.module_id
  ) then
    raise exception 'that prerequisite would create a loop';
  end if;
  return new;
end;
$$;

create trigger module_relations_check
  before insert or update on public.module_relations
  for each row execute function public.check_module_relation();

alter table public.module_relations enable row level security;

create policy "read with module" on public.module_relations for select to authenticated
  using (public.can_view_module(module_id));
create policy "author writes" on public.module_relations for all to authenticated
  using (public.owns_module(module_id))
  with check (public.owns_module(module_id) and public.can_view_module(other_id));

grant select, insert, update, delete on public.module_relations to authenticated;

-- ───────────────────── Images in rich text ─────────────────────
-- Public bucket `lesson-media`; mentors upload into their own folder `<user id>/…`.
-- The editor shrinks images to at most 1600 px before uploading.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-media', 'lesson-media', true, 5242880,
        array['image/webp', 'image/png', 'image/jpeg', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "lesson media is publicly readable"
  on storage.objects for select
  using (bucket_id = 'lesson-media');

create policy "mentors upload lesson media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'lesson-media'
    and public.is_mentor()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "mentors delete their lesson media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'lesson-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
