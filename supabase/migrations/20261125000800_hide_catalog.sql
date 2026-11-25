-- Risse — hide the built-in "Risse catalog" modules (the sample modules from the
-- Figma design) for now, so students and mentors only see mentor-made modules.
--
-- Nothing is deleted: the modules become drafts with no owner, which the
-- visibility rules hide from everyone. Students' enrollments, stars and answers
-- for them are kept. To bring the catalog back:
--   update public.modules set status = 'published' where created_by is null;

update public.modules set status = 'draft' where created_by is null;
