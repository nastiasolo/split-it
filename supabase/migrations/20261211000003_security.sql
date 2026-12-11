-- Security model: Row Level Security on every table + minimal privileges.
--
-- Two layers:
--  1. PRIVILEGES (grant/revoke) decide WHICH OPERATIONS and COLUMNS a role may use at all.
--     Supabase grants anon/authenticated broad access by default — we revoke everything
--     and grant back only what the app needs.
--  2. RLS POLICIES decide WHICH ROWS those operations may touch.
--
-- Writes to money data (expenses, splits, audit log) and to membership/invitations are NOT
-- granted to clients at all: they go through SECURITY DEFINER functions (Phases 5–6),
-- which validate everything and write related rows atomically.

-- ─────────────────────────────────────────────────────────────────────────────
-- Helper functions in a schema the API does not expose.
-- SECURITY DEFINER lets policies check membership without triggering RLS on
-- trip_members again (which would recurse). search_path = '' prevents hijacking.
-- ─────────────────────────────────────────────────────────────────────────────
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.is_trip_member(p_trip_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members m
    where m.trip_id = p_trip_id and m.user_id = (select auth.uid())
  );
$$;

create function private.is_trip_owner(p_trip_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members m
    where m.trip_id = p_trip_id and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- True if the caller and p_user_id are members of at least one common trip.
create function private.shares_trip_with(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.trip_members mine
    join public.trip_members theirs on theirs.trip_id = mine.trip_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  );
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- Trigger functions must never be callable through the API.
revoke execute on function
  public.set_updated_at(),
  public.handle_new_user(),
  public.handle_user_email_change(),
  public.add_trip_owner(),
  public.enforce_trip_rules(),
  public.enforce_trip_active()
from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Privileges: start from nothing
-- ─────────────────────────────────────────────────────────────────────────────
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
-- Tables created by later migrations also start with no client access.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- anon (not signed in): no access to any table.

grant select on public.currencies to authenticated;

-- profiles: email is deliberately NOT selectable — co-members see display names only.
-- (Users read their own email from their auth session.)
grant select (id, display_name, avatar_url, created_at, updated_at) on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- trips: created_by and status are not insertable (defaults apply); created_by is never updatable.
grant select on public.trips to authenticated;
grant insert (name, destination, start_date, end_date, base_currency) on public.trips to authenticated;
grant update (name, destination, start_date, end_date, base_currency, status) on public.trips to authenticated;

grant select on public.trip_members to authenticated;

-- token_hash is never readable through the API.
grant select (id, trip_id, kind, invited_email, created_by, expires_at, revoked_at, used_at, used_by, created_at)
  on public.trip_invitations to authenticated;

grant select on public.expenses to authenticated;
grant select on public.expense_splits to authenticated;
grant select on public.expense_audit_log to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.currencies enable row level security;
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_invitations enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.expense_audit_log enable row level security;

create policy "Currencies are readable by signed-in users"
  on public.currencies for select to authenticated using (true);

create policy "Users see their own profile and people they travel with"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_trip_with(id));

create policy "Users update only their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- The creator clause lets `insert ... returning` work before the owner row is visible.
create policy "Members see their trips"
  on public.trips for select to authenticated
  using (private.is_trip_member(id) or created_by = (select auth.uid()));

create policy "Signed-in users create active trips as themselves"
  on public.trips for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'active');

create policy "Only the owner changes trip settings"
  on public.trips for update to authenticated
  using (private.is_trip_owner(id))
  with check (private.is_trip_owner(id));

create policy "Members see who is in their trips"
  on public.trip_members for select to authenticated
  using (private.is_trip_member(trip_id));

create policy "Owners see their trip's invitations"
  on public.trip_invitations for select to authenticated
  using (private.is_trip_owner(trip_id));

create policy "Members see their trips' expenses"
  on public.expenses for select to authenticated
  using (private.is_trip_member(trip_id));

create policy "Members see their trips' expense splits"
  on public.expense_splits for select to authenticated
  using (private.is_trip_member(trip_id));

create policy "Members see their trips' expense history"
  on public.expense_audit_log for select to authenticated
  using (private.is_trip_member(trip_id));
