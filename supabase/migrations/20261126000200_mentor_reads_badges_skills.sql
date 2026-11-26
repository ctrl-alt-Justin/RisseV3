-- Mentor student profile: mentors can also read the badges and skills of
-- students in their classes (profiles, enrollments, lesson progress, stars and
-- progression answers were already readable — see the mentor migration).
create policy "mentor reads students" on public.user_badges for select to authenticated
  using (public.teaches_student(user_id));
create policy "mentor reads students" on public.user_skills for select to authenticated
  using (public.teaches_student(user_id));
