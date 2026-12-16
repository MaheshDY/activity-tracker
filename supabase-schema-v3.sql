-- Run in Supabase SQL Editor (safe to run on existing data)

-- 1. Add points column to activities (default 1 pt per activity)
alter table activities add column if not exists points integer not null default 1;

-- 2. Add category column for the donut chart breakdown
alter table activities add column if not exists category text not null default 'Other';

-- 3. Partner can now INSERT/DELETE completions for the other user's activities
--    (so either person can check off the other's tasks)
drop policy if exists "Partner can read completions" on completions;
drop policy if exists "Owner can manage completions" on completions;

create policy "Owner can manage completions"
  on completions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Partner can read AND write completions (insert/delete) for partner's activities
create policy "Partner can read completions"
  on completions for select
  using (
    user_id = auth.uid()
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.partner_id = completions.user_id
    )
  );

create policy "Partner can insert completions"
  on completions for insert
  with check (
    auth.uid() = user_id
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.partner_id = completions.user_id
    )
  );

create policy "Partner can delete completions"
  on completions for delete
  using (
    auth.uid() = user_id
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.partner_id = completions.user_id
    )
  );

-- 4. Update existing activities with sensible defaults
update activities set category = 'Fitness' where lower(name) like '%gym%' or lower(name) like '%zumba%' or lower(name) like '%walk%' or lower(name) like '%run%';
update activities set category = 'Learning' where lower(name) like '%study%' or lower(name) like '%german%' or lower(name) like '%google%' or lower(name) like '%leetcode%' or lower(name) like '%read%';
update activities set category = 'Wellness' where lower(name) like '%sleep%' or lower(name) like '%wake%' or lower(name) like '%meditat%' or lower(name) like '%water%';

-- 5. Update points for existing activities
update activities set points = 15 where lower(name) like '%gym%' or lower(name) like '%zumba%';
update activities set points = 10 where lower(name) like '%study%' or lower(name) like '%german%' or lower(name) like '%google%' or lower(name) like '%leetcode%';
update activities set points = 5 where lower(name) like '%sleep%' or lower(name) like '%wake%' or lower(name) like '%meditat%';
