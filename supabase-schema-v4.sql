-- ============================================================
-- schema v4: grant fixes, secure partner invites, idempotent
-- Run this in full in the Supabase SQL Editor
-- ============================================================

-- ── 1. GRANT table privileges to roles ──────────────────────
-- RLS alone is not enough; Supabase also needs explicit grants.
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on table activities   to authenticated;
grant select, insert, update, delete on table completions  to authenticated;
grant select, insert, update, delete on table profiles     to authenticated;
grant select                          on table activities   to anon;
grant select                          on table completions  to anon;
grant select                          on table profiles     to anon;

-- ── 2. Partner invite table (secure mutual linking) ─────────
-- Instead of pasting a UUID and instantly linking, user A sends
-- an invite; user B accepts it.  Only the invited user can accept.
create table if not exists partner_invites (
  id          uuid primary key default gen_random_uuid(),
  from_user   uuid not null references auth.users(id) on delete cascade,
  to_user     uuid not null references auth.users(id) on delete cascade,
  status      text not null default 'pending'  -- pending | accepted | declined
                check (status in ('pending', 'accepted', 'declined')),
  created_at  timestamptz default now(),
  unique(from_user, to_user)
);

alter table partner_invites enable row level security;

grant select, insert, update on table partner_invites to authenticated;

-- Sender can create an invite to any user, and read/cancel their own
create policy "Can create invite"
  on partner_invites for insert
  with check (auth.uid() = from_user);

create policy "Participants can view invite"
  on partner_invites for select
  using (auth.uid() = from_user or auth.uid() = to_user);

-- Only the RECIPIENT can accept or decline
create policy "Recipient can respond"
  on partner_invites for update
  using (auth.uid() = to_user)
  with check (auth.uid() = to_user);

-- Sender can cancel (delete) their own pending invite
create policy "Sender can cancel"
  on partner_invites for delete
  using (auth.uid() = from_user);

-- ── 3. Function: accept_partner_invite ───────────────────────
-- Runs as SECURITY DEFINER so it can write both sides of profiles.partner_id
-- atomically, without exposing update-any-row to the client.
create or replace function accept_partner_invite(invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from  uuid;
  v_to    uuid;
begin
  -- Fetch and validate invite
  select from_user, to_user into v_from, v_to
  from partner_invites
  where id = invite_id
    and status = 'pending'
    and to_user = auth.uid();   -- caller must be the recipient

  if not found then
    raise exception 'Invite not found or not addressed to you';
  end if;

  -- Abort if either side already has a partner
  if exists (select 1 from profiles where id in (v_from, v_to) and partner_id is not null) then
    raise exception 'One or both users are already linked to a partner';
  end if;

  -- Link both directions
  update profiles set partner_id = v_to   where id = v_from;
  update profiles set partner_id = v_from where id = v_to;

  -- Mark invite accepted
  update partner_invites set status = 'accepted' where id = invite_id;
end;
$$;

-- ── 4. Function: unlink_partner ──────────────────────────────
create or replace function unlink_partner()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_partner uuid;
begin
  select partner_id into v_partner
  from profiles where id = auth.uid();

  if v_partner is null then
    raise exception 'You are not linked to a partner';
  end if;

  update profiles set partner_id = null where id = auth.uid();
  update profiles set partner_id = null where id = v_partner;
end;
$$;

-- ── 5. Re-declare RLS policies cleanly ──────────────────────

-- profiles
drop policy if exists "Anyone can read profiles"       on profiles;
drop policy if exists "Users can update own profile"   on profiles;
drop policy if exists "Users can insert own profile"   on profiles;

create policy "Users can read own and partner profile"
  on profiles for select
  using (
    id = auth.uid()
    or partner_id = auth.uid()
    or exists (
      select 1 from profiles p2
      where p2.id = auth.uid() and p2.partner_id = profiles.id
    )
  );

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert
  with check (auth.uid() = id);

-- activities
drop policy if exists "Users can manage own activities"  on activities;
drop policy if exists "Owner can manage activities"      on activities;
drop policy if exists "Partner can read activities"      on activities;

create policy "Owner can manage activities"
  on activities for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Partner can read activities"
  on activities for select
  using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
        and profiles.partner_id = activities.user_id
    )
  );

-- completions
drop policy if exists "Users can manage own completions"  on completions;
drop policy if exists "Owner can manage completions"      on completions;
drop policy if exists "Partner can read completions"      on completions;
drop policy if exists "Partner can insert completions"    on completions;
drop policy if exists "Partner can delete completions"    on completions;

create policy "Owner can manage completions"
  on completions for all
  using  (auth.uid() = user_id)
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

-- ── 6. Add columns if not already there (from v3) ───────────
alter table activities add column if not exists points   integer not null default 1;
alter table activities add column if not exists category text    not null default 'Other';

-- ── 7. Auto-create profile on signup (refresh) ───────────────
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

-- Backfill any users who signed up before this trigger existed
insert into profiles (id, display_name)
select id, split_part(email, '@', 1)
from auth.users
on conflict (id) do nothing;
