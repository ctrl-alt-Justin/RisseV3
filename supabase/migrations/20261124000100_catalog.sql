-- Risse — catalog content (shared by all students), taken from the Figma design.

insert into public.badges (id, name) values
  ('sensor-scout',        'Sensor Scout'),
  ('behavior-programmer', 'Behavior Programmer'),
  ('motion-builder',      'Motion Builder');

insert into public.modules (id, title, level, topic, skills, step_count, badge_id, sort_order) values
  ('intro-robotics',     'Introduction to Robotics',         'Beginner',     'Inputs, Output, and Signals', '', 5, null, 10),
  ('feedback-control',   'Feedback and Autonomous Control',  'Advanced',     'Feedback and Error',          '', 7, null, 20),
  ('sensors-perception', 'Sensors & Perception',             'Beginner',     '',
     'Component identification, circuit assembly, electrical troubleshooting', 3, 'sensor-scout', 30),
  ('robot-behavior',     'Programming Robot Behavior',       'Intermediate', '',
     'Programming logic, conditional behavior, sensor-driven decisions', 5, 'behavior-programmer', 40),
  ('electronics-motor',  'Electronics and Motor Control',    'Beginner',     '',
     'Circuit fundamentals, motor control, power management', 4, 'motion-builder', 50),
  ('sumobot-design',     'Sumobot Design & Competition',     'Advanced',     '',
     'Mechanical design, strategic programming, performance optimization', 6, null, 60);

insert into public.concepts (id, name, x, y, label_y, style, sort_order) values
  ('actuation',        'Actuation',        1002, 193, 259.5, 'rg-sm',   10),
  ('outputs',          'Outputs',           665, 273, 339.5, 'bms-sm',  20),
  ('control-loops',    'Control Loops',     856, 419, 485.5, 'ms-sm',   30),
  ('pid',              'PID',               514, 452, 518.5, 'ms-sm',   40),
  ('tuning',           'Tuning',            718, 610, 676.5, 'ms-sm',   50),
  ('microcontrollers', 'Microcontrollers', 1266, 432, 533.5, 'bms-lg',  60),
  ('robot-components', 'Robot Components', 1008, 653, 754.5, 'rg-lg',   70),
  ('inputs',           'Inputs',           1587, 465, 513.5, 'plain-a', 80),
  ('sensing',          'Sensing',          1484, 629, 677.5, 'plain-b', 90);
