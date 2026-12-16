-- Run this in your Supabase SQL editor

-- Activities table: each user's list of activities
create table activities (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  frequency text not null default 'daily', -- 'daily' or 'weekly'
  days_of_week integer[] default null, -- null = daily; [0,1,2,...] for weekly (0=Sun)
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Completions table: a record per activity per day it was checked
create table completions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  activity_id uuid references activities(id) on delete cascade not null,
  completed_date date not null,
  created_at timestamptz default now(),
  unique(activity_id, completed_date)
);

-- Row-level security: users only see their own data
alter table activities enable row level security;
alter table completions enable row level security;

create policy "Users can manage own activities"
  on activities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can manage own completions"
  on completions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
