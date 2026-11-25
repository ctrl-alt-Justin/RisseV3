-- Risse — recall (progression checker) and constellation placement.
--
-- • Mentors write recall cards for a module; students answer them in their own
--   words from Your Space. Each answer is kept, and spaced repetition in the app
--   decides which cards are due.
-- • Stars keep their saved spot in Your Space. When a new star is earned the
--   app re-arranges the sky once (linked modules close together) and saves it.

-- ─────────────────────────── Recall cards ───────────────────────────
create table public.recall_cards (
  id          uuid primary key default gen_random_uuid(),
  module_id   text not null references public.modules (id) on delete cascade,
  category    text not null default 'Conceptual Understanding',
  prompt      text not null default '',
  position    int not null default 0,
  created_at  timestamptz not null default now()
);
create index recall_cards_module_idx on public.recall_cards (module_id, position);

alter table public.recall_cards enable row level security;
create policy "read with module" on public.recall_cards for select to authenticated
  using (public.can_view_module(module_id));
create policy "author writes" on public.recall_cards for all to authenticated
  using (public.owns_module(module_id)) with check (public.owns_module(module_id));
grant select, insert, update, delete on public.recall_cards to authenticated;

-- A student's answer to one card. `card_key` is the recall card id, or
-- `lesson:<id>` / `module:<id>:<n>` for questions the app generates when a
-- module has no written cards.
create table public.recall_responses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  module_id   text not null references public.modules (id) on delete cascade,
  card_key    text not null,
  answer      text not null check (length(trim(answer)) > 0),
  answered_at timestamptz not null default now()
);
create index recall_responses_user_idx on public.recall_responses (user_id, module_id, answered_at);

alter table public.recall_responses enable row level security;
create policy "own rows" on public.recall_responses for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own answers" on public.recall_responses for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_module(module_id));
create policy "mentor reads students" on public.recall_responses for select to authenticated
  using (public.teaches_student(user_id));
grant select, insert on public.recall_responses to authenticated;

-- ─────────────────────── Constellation placement ───────────────────────
-- `placed` is false for a star the app hasn't arranged yet (new, or from before this migration).
alter table public.user_stars add column placed boolean not null default false;

/** Save the arranged positions of the signed-in student's stars. p = [{ module_id, x, y }, …] */
create function public.save_star_positions(p jsonb)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.user_stars s
     set x = greatest(0, least(1920, (e ->> 'x')::real)),
         y = greatest(0, least(1080, (e ->> 'y')::real)),
         placed = true
    from jsonb_array_elements(p) e
   where s.user_id = auth.uid()
     and s.module_id = e ->> 'module_id';
end;
$$;
grant execute on function public.save_star_positions(jsonb) to authenticated;
