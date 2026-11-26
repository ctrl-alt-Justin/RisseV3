-- Risse — a class (section) belongs to a subject.
--
-- The mentor's Your Space groups classes by subject: each subject is a region
-- of the sky and each class is a star in it. Blank = the app falls back to the
-- most common topic of the class's assigned modules.

alter table public.classes add column subject text not null default '';
