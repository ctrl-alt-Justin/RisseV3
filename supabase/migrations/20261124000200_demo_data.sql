-- Risse — optional demo data.
--
-- `load_demo_data()` fills the *calling* student's account with the sample
-- content from the Figma design (logs, projects, enrollments, skills, a badge,
-- concept mastery). The app offers it on an empty account.
--
-- It runs as SECURITY DEFINER so it can award a badge and concept mastery,
-- which students can't write directly. Drop this function before production:
--   drop function public.load_demo_data();

create function public.load_demo_data()
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  p_sumobot uuid;
  p_line uuid;
  p_robulance uuid;
begin
  if uid is null then
    raise exception 'must be signed in';
  end if;

  -- Only for empty accounts, so it can't duplicate data.
  if exists (select 1 from public.projects where user_id = uid)
     or exists (select 1 from public.logs where user_id = uid) then
    raise exception 'account already has data';
  end if;

  update public.profiles
     set full_name = case when full_name = '' then 'Adriel Justin Dela Cruz' else full_name end,
         school    = case when school = '' then 'Rizal Polytechnic de Muntinlupa' else school end,
         grade     = case when grade = '' then 'Grade 10' else grade end
   where id = uid;

  insert into public.projects (user_id, name, tags, featured, created_at) values
    (uid, 'Sumobot',              array['Robotics', 'Sensors', 'Competition'], true,  '2026-07-18')
    returning id into p_sumobot;
  insert into public.projects (user_id, name, tags, featured, created_at) values
    (uid, 'Line Tracing',         array['Robotics', 'Sensors', 'Control'],     true,  '2026-09-27')
    returning id into p_line;
  insert into public.projects (user_id, name, tags, featured, created_at) values
    (uid, 'Robulance',            array['Robotics', 'Automation'],             true,  '2026-09-10')
    returning id into p_robulance;
  insert into public.projects (user_id, name, featured, created_at) values
    (uid, 'Grammarly Logic',      false, '2026-07-18'),
    (uid, 'Coffee Shop Solution', false, '2026-09-04');

  insert into public.logs (user_id, project_id, title, question, created_at) values
    (uid, p_sumobot, 'Sumobot Turning Issues',
      'How can I make the robot stop turning at the correct angle instead of overshooting?', '2026-11-14'),
    (uid, p_sumobot, 'Choosing the Right Sensors',
      'Would an ultrasonic sensor or an infrared sensor be better for detecting opponents during a competition?', '2026-11-03'),
    (uid, p_sumobot, 'Motor Speed and Torque',
      'If I use a heavier robot, will I need motors with higher torque?', '2026-10-25'),
    (uid, p_line, 'Line Detection Logic',
      'How should the robot decide when to turn around after detecting the edge of the arena?', '2026-10-23'),
    (uid, p_robulance, 'Understanding PID Control',
      'Can you explain how PID control helps a robot correct its movement, using my Sumobot as an example?', '2026-10-14');

  insert into public.enrollments (user_id, module_id, completed_steps) values
    (uid, 'intro-robotics', 4),
    (uid, 'feedback-control', 2)
  on conflict do nothing;

  insert into public.module_favorites (user_id, module_id) values (uid, 'robot-behavior')
  on conflict do nothing;

  insert into public.user_skills (user_id, skill) values
    (uid, 'Feedback analysis'), (uid, 'Control tuning'), (uid, 'Motion accuracy'),
    (uid, 'Performance evaluation'), (uid, 'Component identification'),
    (uid, 'Basic system understanding'), (uid, 'Hardware integration')
  on conflict do nothing;

  insert into public.user_badges (user_id, badge_id) values (uid, 'motion-builder')
  on conflict do nothing;

  insert into public.user_concepts (user_id, concept_id, status)
  select uid, id, case when id in ('inputs', 'sensing') then 'learning' else 'mastered' end::public.concept_status
    from public.concepts
  on conflict do nothing;
end;
$$;

revoke execute on function public.load_demo_data() from public, anon;
grant execute on function public.load_demo_data() to authenticated;
