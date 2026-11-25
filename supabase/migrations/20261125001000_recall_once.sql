-- Risse — Recall and Application are each taken once.
--
-- A student answers each question once; that first result is what colours and
-- sizes the module's star. (Unenrolling clears the answers, so the module can
-- be taken again from scratch.)
--
-- Earlier practice may have left several answers per question: keep only the
-- first, then allow at most one answer per student per question.

delete from public.recall_responses r
 using public.recall_responses o
 where r.user_id = o.user_id
   and r.card_key = o.card_key
   and (o.answered_at, o.id) < (r.answered_at, r.id);

create unique index recall_responses_once_idx on public.recall_responses (user_id, card_key);
