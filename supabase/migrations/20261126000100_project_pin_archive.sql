-- Notebooks kebab menu on project cards: pin to the top, or archive out of the way.
-- (Deleting a project keeps its logs: logs.project_id is "on delete set null".)
alter table public.projects
  add column if not exists pinned   boolean not null default false,
  add column if not exists archived boolean not null default false;
