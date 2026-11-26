-- Notebooks kebab menu: pin a log to the top of the list, or archive it out of the way.
alter table public.logs
  add column if not exists pinned   boolean not null default false,
  add column if not exists archived boolean not null default false;
