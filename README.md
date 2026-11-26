# Risse

Web app built from the Risse Figma design: Vite + React + TypeScript + Tailwind, with Supabase for sign-in and data.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the two values (see below)
npm run dev                  # http://localhost:5173
```

## Supabase setup (one time)

1. Create a project at [supabase.com](https://supabase.com).
2. **Create the tables**: open *SQL Editor* and run each file in `supabase/migrations/`, in name order:
   1. `20261124000000_init.sql`: tables, triggers, row-level security
   2. `20261124000100_catalog.sql`: modules, badges, and constellation concepts
   3. `20261124000200_demo_data.sql`: optional `load_demo_data()` helper (sample content for an empty account)
   4. `20261125000000_grants.sql`: table permissions for signed-in users (fixes "permission denied for table …")
   5. `20261125000100_mentor.sql`: mentor view (roles, classes, authored modules, lessons, prerequisites, lesson progress)
   6. `20261125000200_progress.sql`: resume points, permanent stars for completed modules, anti-cheat on progress
   7. `20261125000300_avatars.sql`: `avatars` storage bucket for profile photos (users can only change their own)
   8. `20261125000400_unenroll.sql`: `unenroll_module()` (a student resets their own progress and star for one module)
   9. `20261125000500_module_links.sql`: several topics per module, prerequisite/related links between modules, and the `lesson-media` bucket for images uploaded into lessons
   10. `20261125000600_recall.sql`: recall cards and students' answers (the progression checker behind each star), and saved star positions in Your Space
   11. `20261125000700_progression.sql`: the progression ladder (Recall → Application → Retention → Mastery): typed, auto-graded questions and right/wrong answers
   12. `20261125000800_hide_catalog.sql`: hides the built-in sample ("Risse catalog") modules for now; the file shows the one line that brings them back
   13. `20261125000900_unenroll_progression.sql`: unenrolling also clears the student's Recall / Application answers for that module
   14. `20261125001000_recall_once.sql`: Recall and Application are each taken once (one answer per student per question)
   15. `20261125001100_class_subject.sql`: classes get a subject (the regions of the mentor's Your Space)

   (Or, with the Supabase CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`.)
3. **Keys**: *Project Settings → API*. Copy the Project URL and the anon/publishable key into `.env.local`.
4. **Auth URLs**: *Authentication → URL Configuration*. Set Site URL to `http://localhost:5173` (and add your production URL later).
5. *(Optional)* **Google sign-in**: *Authentication → Providers → Google*. Add your Google OAuth client ID and secret.

**Make someone a mentor.** Everyone signs up as a student. To give an account the mentor view, run this in the SQL Editor:

```sql
update public.profiles set role = 'mentor' where email = 'teacher@example.com';
```

Mentors see **Classes** and **Library** instead of the student tabs. Students can't change their own role.

New student accounts start empty. On the Notebooks page, **Or load sample data** fills the account with the content from the Figma design.

## Data model

| Table | What | Who can write |
|---|---|---|
| `profiles` | name, school, grade (auto-created on sign-up) | owner (update) |
| `projects`, `logs` | Notebooks content; logs can belong to a project | owner |
| `enrollments`, `module_favorites` | module progress and ☆ favorites | owner |
| `user_skills` | "Demonstrated Skills" | owner |
| `user_badges`, `user_concepts` | earned badges and concept mastery | read-only for students |
| `modules`, `badges`, `concepts` | shared catalog | read-only (edit in the dashboard) |
| `modules` (authored) | mentor-made modules: draft or published, rich-text description | the mentor who created it |
| `module_lessons`, `lesson_prerequisites` | lesson nodes (rich-text content, map position) and their prerequisites | the module's author |
| `classes`, `class_members`, `class_modules` | classes, their students, assigned modules | the class's mentor |
| `lesson_progress` | lessons a student completed (prerequisites enforced) | owner; their mentors can read it |
| `user_stars` | one permanent star per completed module, with its fixed spot in Your Space | awarded by the database only |

Row-level security means each student only ever sees their own rows.

Before going to production, drop the demo helper:
`drop function public.load_demo_data();`

## Project layout

- `src/pages/`: Home, Notebooks, Ask Risse, Modules, Profile, Login
- `src/components/`: sidebar, layout, shared UI
- `src/data/queries.ts`: all Supabase reads and writes (TanStack Query hooks)
- `src/lib/database.types.ts`: database types; regenerate with
  `npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts`
- `src/index.css`: design tokens. `--ui-scale` controls the overall zoom.
