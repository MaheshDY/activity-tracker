-- Run this AFTER creating both user accounts in Supabase Auth
-- Replace the UUIDs below with the actual user IDs from Supabase Auth > Users

-- ============ YOUR ACTIVITIES ============
-- Replace 'YOUR_USER_ID_HERE' with your actual Supabase user UUID

insert into activities (user_id, name, frequency, days_of_week) values
  ('YOUR_USER_ID_HERE', 'Wake up at 5am', 'daily', null),
  ('YOUR_USER_ID_HERE', 'Study for Google', 'daily', null),
  ('YOUR_USER_ID_HERE', 'Gym', 'daily', null),
  ('YOUR_USER_ID_HERE', 'Sleep at 10pm', 'daily', null);

-- ============ WIFE'S ACTIVITIES ============
-- Replace 'WIFE_USER_ID_HERE' with your wife's actual Supabase user UUID

insert into activities (user_id, name, frequency, days_of_week) values
  ('WIFE_USER_ID_HERE', 'Wake up at 5am', 'daily', null),
  ('WIFE_USER_ID_HERE', 'German class', 'daily', null),
  ('WIFE_USER_ID_HERE', 'Gym', 'daily', null),
  ('WIFE_USER_ID_HERE', 'Study German', 'daily', null),
  ('WIFE_USER_ID_HERE', 'Sleep at 10pm', 'daily', null);
