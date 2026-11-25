-- Risse — the progression ladder: Recall → Application → Retention → Mastery.
--
-- Recall cards become typed, auto-graded questions:
--   recall:      multiple_choice · identification · fill_blank
--   application: rank · two_tier · whos_right
--   (retention and mastery are reserved for later)
-- `prompt` is the question text (for fill_blank, the sentence with each blank's
-- answer wrapped in {{ }}). `data` holds choices and the answer key.
-- Run after 20261125000600_recall.sql.

alter table public.recall_cards
  add column stage text not null default 'recall'
    check (stage in ('recall', 'application', 'retention', 'mastery')),
  add column type text not null default 'identification'
    check (type in ('multiple_choice', 'identification', 'fill_blank', 'rank', 'two_tier', 'whos_right')),
  add column data jsonb not null default '{}';

create index recall_cards_stage_idx on public.recall_cards (module_id, stage, position);

-- Each answer records its stage, whether it was right, and the raw answer.
alter table public.recall_responses
  add column stage text not null default 'recall',
  add column correct boolean not null default false,
  add column response jsonb;
