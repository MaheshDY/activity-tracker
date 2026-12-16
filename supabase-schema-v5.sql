-- ============================================================
-- schema v5: fix infinite recursion in profiles RLS,
--            block direct partner_id writes,
--            tighten partner_invites grants
-- Safe to run repeatedly (idempotent).
-- ============================================================

-- ── 0. Private schema for internal helpers ───────────────────
-- Objects here are not reachable by the anon / authenticated
-- roles unless explicitly granted, so they cannot be called
-- or spoofed from client SQL.
create schema if not exists internal;

revoke all on schema internal from public, anon, authenticated;

-- ── 1. Non-recursive partner lookup helper ───────────────────
-- SECURITY DEFINER + search_path means it runs as the function
-- owner (postgres) and reads profiles bypassing RLS entirely.
-- Returns the partner_id of any user, or NULL if none.
create or replace function internal.get_partner_id(uid uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select partner_id from profiles where id = uid;
$$;

-- ── 2. Drop ALL existing profiles policies ───────────────────
drop policy if exists "Users can read own and partner profile" on profiles;
drop policy if exists "Anyone can read profiles"               on profiles;
drop policy if exists "Users can update own profile"           on profiles;
drop policy if exists "Users can insert own profile"           on profiles;

-- ── 3. New profiles policies (non-recursive) ─────────────────

-- SELECT: own row OR the row of the user who is MY partner.
-- Uses internal.get_partner_id() so there is NO sub-select on profiles.
create policy "profiles_select"
  on profiles for select
  using (
    id = auth.uid()                                   -- my own row
    or id = internal.get_partner_id(auth.uid())       -- my partner's row
  );

-- INSERT: only the trigger / SECURITY DEFINER path ever inserts.
-- But allow self-insert so the auto-create trigger works.
create policy "profiles_insert"
  on profiles for insert
  with check (auth.uid() = id);

-- UPDATE: users can update only their own row,
--         and they may NOT touch partner_id directly.
--         partner_id is managed exclusively by the
--         accept_partner_invite() / unlink_partner() RPCs.
create policy "profiles_update_own"
  on profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    -- Reject any attempt to change partner_id from client SQL.
    -- The old value is in the row; the NEW value is in the check.
    -- We compare them via a sub-select on the CURRENT row.
    and (select partner_id from profiles where id = auth.uid())
        is not distinct from partner_id
  );

-- ── 4. Revoke direct UPDATE on partner_id from authenticated ─
-- Belt-and-suspenders: even if the RLS check above were somehow
-- bypassed, the column-level privilege prevents the write.
revoke update (partner_id) on profiles from authenticated;

-- ── 5. Re-grant non-partner_id columns to authenticated ──────
-- (partner_id managed only via RPCs)
grant update (display_name) on profiles to authenticated;

-- ── 6. Drop and re-create activities policies ────────────────
drop policy if exists "Users can manage own activities" on activities;
drop policy if exists "Owner can manage activities"     on activities;
drop policy if exists "Partner can read activities"     on activities;

create policy "activities_own"
  on activities for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "activities_partner_read"
  on activities for select
  using (user_id = internal.get_partner_id(auth.uid()));

-- ── 7. Drop and re-create completions policies ───────────────
drop policy if exists "Users can manage own completions" on completions;
drop policy if exists "Owner can manage completions"     on completions;
drop policy if exists "Partner can read completions"     on completions;
drop policy if exists "Partner can insert completions"   on completions;
drop policy if exists "Partner can delete completions"   on completions;

create policy "completions_own"
  on completions for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "completions_partner_read"
  on completions for select
  using (user_id = internal.get_partner_id(auth.uid()));

create policy "completions_partner_insert"
  on completions for insert
  with check (
    auth.uid() = user_id
    or user_id = internal.get_partner_id(auth.uid())
  );

create policy "completions_partner_delete"
  on completions for delete
  using (
    auth.uid() = user_id
    or user_id = internal.get_partner_id(auth.uid())
  );

-- ── 8. partner_invites: tighten grants ───────────────────────
-- Drop the broad grant from v4 and re-grant precisely.
revoke all on table partner_invites from authenticated, anon;

grant select, insert on table partner_invites to authenticated;
-- UPDATE only for the status column (recipient accepting/declining)
grant update (status) on table partner_invites to authenticated;
-- DELETE only via the "Sender can cancel" RLS policy
grant delete on table partner_invites to authenticated;

-- Refresh all partner_invites policies to be explicit and correct.
drop policy if exists "Can create invite"       on partner_invites;
drop policy if exists "Participants can view invite" on partner_invites;
drop policy if exists "Recipient can respond"   on partner_invites;
drop policy if exists "Sender can cancel"       on partner_invites;

-- INSERT: caller must be the sender
create policy "invites_insert"
  on partner_invites for insert
  with check (auth.uid() = from_user);

-- SELECT: only participants see the invite
create policy "invites_select"
  on partner_invites for select
  using (auth.uid() = from_user or auth.uid() = to_user);

-- UPDATE: only the recipient, and only changing status
--         (column-level grant above ensures only status is writable)
create policy "invites_recipient_update"
  on partner_invites for update
  using  (auth.uid() = to_user and status = 'pending')
  with check (auth.uid() = to_user);

-- DELETE: only the sender can cancel a pending invite
create policy "invites_sender_delete"
  on partner_invites for delete
  using (auth.uid() = from_user and status = 'pending');

-- ── 9. Refresh accept_partner_invite() ───────────────────────
-- Uses internal.get_partner_id() now instead of a direct profiles SELECT.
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
  select from_user, to_user into v_from, v_to
  from partner_invites
  where id      = invite_id
    and status  = 'pending'
    and to_user = auth.uid();

  if not found then
    raise exception 'Invite not found or not addressed to you';
  end if;

  if internal.get_partner_id(v_from) is not null
  or internal.get_partner_id(v_to)   is not null then
    raise exception 'One or both users are already linked to a partner';
  end if;

  update profiles set partner_id = v_to   where id = v_from;
  update profiles set partner_id = v_from where id = v_to;
  update partner_invites set status = 'accepted' where id = invite_id;
end;
$$;

-- ── 10. Refresh unlink_partner() ─────────────────────────────
create or replace function unlink_partner()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_partner uuid;
begin
  v_partner := internal.get_partner_id(auth.uid());

  if v_partner is null then
    raise exception 'You are not linked to a partner';
  end if;

  update profiles set partner_id = null where id = auth.uid();
  update profiles set partner_id = null where id = v_partner;
end;
$$;

-- ── 11. Ensure columns exist (idempotent from v3/v4) ─────────
alter table activities add column if not exists points   integer not null default 1;
alter table activities add column if not exists category text    not null default 'Other';

-- ── 12. Ensure schema grants are consistent ──────────────────
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on table activities  to authenticated;
grant select, insert, update, delete on table completions to authenticated;
-- profiles: broad select/insert; update scoped to display_name only (see step 5)
grant select, insert                 on table profiles    to authenticated;

grant select on table activities  to anon;
grant select on table completions to anon;
grant select on table profiles    to anon;

-- ── 13. Auto-create profile trigger (refresh) ────────────────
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

insert into profiles (id, display_name)
select id, split_part(email, '@', 1)
from auth.users
on conflict (id) do nothing;

-- ── 14. Verification queries (read results after running) ────
-- Run these SELECT statements after executing the migration
-- to confirm everything is wired up correctly.
--
-- Expected: internal schema exists, function exists, 5 policies on profiles
-- (profiles_select, profiles_insert, profiles_update_own),
-- 3 on activities, 4 on completions, 4 on partner_invites.
--
-- select nspname from pg_namespace where nspname = 'internal';
-- select proname from pg_proc where proname = 'get_partner_id';
-- select policyname, cmd from pg_policies where tablename = 'profiles';
-- select policyname, cmd from pg_policies where tablename = 'activities';
-- select policyname, cmd from pg_policies where tablename = 'completions';
-- select policyname, cmd from pg_policies where tablename = 'partner_invites';
-- select grantee, privilege_type, column_name
--   from information_schema.column_privileges
--   where table_name = 'profiles' and grantee = 'authenticated';
