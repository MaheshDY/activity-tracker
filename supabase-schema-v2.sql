-- RUN THIS IN SUPABASE SQL EDITOR
-- (safe to run on existing data — only adds new things)

-- ── Profiles ────────────────────────────────────────────────────────────────
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  partner_id uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);

alter table profiles enable row level security;

-- Users can read any profile (needed to show partner's name)
create policy "Anyone can read profiles"
  on profiles for select using (true);

-- Users can only update their own profile
create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert with check (auth.uid() = id);

-- Auto-create a profile row when a new user signs up
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ── Activities ───────────────────────────────────────────────────────────────
create table if not exists activities (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  frequency text not null default 'daily',
  days_of_week integer[] default null,
  is_active boolean default true,
  created_at timestamptz default now()
);

alter table activities enable row level security;

drop policy if exists "Users can manage own activities" on activities;

-- Owner can do everything
create policy "Owner can manage activities"
  on activities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Partner can read activities
create policy "Partner can read activities"
  on activities for select
  using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.partner_id = activities.user_id
    )
  );

-- ── Completions ──────────────────────────────────────────────────────────────
create table if not exists completions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  activity_id uuid references activities(id) on delete cascade not null,
  completed_date date not null,
  created_at timestamptz default now(),
  unique(activity_id, completed_date)
);

alter table completions enable row level security;

drop policy if exists "Users can manage own completions" on completions;

create policy "Owner can manage completions"
  on completions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Partner can read completions"
  on completions for select
  using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.partner_id = completions.user_id
    )
  );

-- ── Backfill profiles for existing users ─────────────────────────────────────
insert into profiles (id, display_name)
select id, split_part(email, '@', 1)
from auth.users
on conflict (id) do nothing;
