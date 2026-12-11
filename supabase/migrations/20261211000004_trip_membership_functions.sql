-- Trip membership and invitations.
--
-- Clients cannot write trip_members or trip_invitations directly (see security migration).
-- These SECURITY DEFINER functions are the only way in: each one checks who is calling,
-- validates everything, and then writes with elevated rights.
--
-- Error handling: user-facing problems are raised with SQLSTATE P0001 and an English
-- message the app can show as-is. Joining returns a STATUS instead of raising, because a
-- raised error would also roll back the record of a failed attempt (needed for rate limiting).

-- ─────────────────────────────────────────────────────────────────────────────
-- Private helpers
-- ─────────────────────────────────────────────────────────────────────────────

-- Failed join attempts, for rate limiting guesses of invitation codes.
create table private.invitation_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  attempted_at timestamptz not null default now()
);
create index invitation_attempts_user_time_idx on private.invitation_attempts (user_id, attempted_at desc);
revoke all on private.invitation_attempts from public, anon, authenticated;

create function private.current_email() returns extensions.citext
language sql stable security definer set search_path = '' as $$
  select u.email::extensions.citext from auth.users u where u.id = (select auth.uid());
$$;

-- 8 characters from an unambiguous 32-letter alphabet (no 0/O, 1/I) → 40 bits of randomness.
-- 256 is divisible by 32, so `byte % 32` has no bias.
create function private.generate_invitation_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  result text := '';
begin
  for i in 0..7 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return result;
end;
$$;

-- 32 random bytes as URL-safe base64 (43 characters).
create function private.generate_invitation_token() returns text
language sql volatile set search_path = '' as $$
  select rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
$$;

-- Codes are forgiving ("abcd-efgh" → "ABCDEFGH"); link tokens are used exactly.
create function private.normalize_invitation_secret(p_secret text) returns text
language sql immutable set search_path = '' as $$
  select case
    when length(regexp_replace(coalesce(p_secret, ''), '[^A-Za-z0-9]', '', 'g')) = 8
      then upper(regexp_replace(p_secret, '[^A-Za-z0-9]', '', 'g'))
    else btrim(coalesce(p_secret, ''))
  end;
$$;

create function private.is_rate_limited(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 10 from private.invitation_attempts a
  where a.user_id = p_user_id and a.attempted_at > now() - interval '15 minutes';
$$;

-- Finds a usable invitation for a secret: not revoked, not expired, email invitations unused
-- and addressed to the caller. Returns null otherwise (callers report a generic "invalid").
create function private.find_invitation(p_secret text) returns public.trip_invitations
language sql stable security definer set search_path = '' as $$
  select i.* from public.trip_invitations i
  where i.token_hash = extensions.digest(private.normalize_invitation_secret(p_secret), 'sha256')
    and i.revoked_at is null
    and i.expires_at > now()
    and (i.kind <> 'email' or (i.used_at is null and i.invited_email = private.current_email()))
  limit 1;
$$;

-- Only called from inside the SECURITY DEFINER functions below (which run as the owner),
-- so API roles get no direct access.
revoke all on function
  private.current_email(),
  private.generate_invitation_code(),
  private.generate_invitation_token(),
  private.normalize_invitation_secret(text),
  private.is_rate_limited(uuid),
  private.find_invitation(text)
from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Owner: create and revoke invitations
-- ─────────────────────────────────────────────────────────────────────────────
create function public.create_invitation(p_trip_id uuid, p_kind text, p_email text default null)
returns table (invitation_id uuid, secret text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_email extensions.citext;
  v_secret text;
  v_expires timestamptz;
  v_id uuid;
begin
  if not private.is_trip_owner(p_trip_id) then
    raise exception 'Only the trip owner can invite people.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.trips t where t.id = p_trip_id and t.status = 'archived') then
    raise exception 'Archived trips can''t take new members. Restore the trip first.' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('link', 'code', 'email') then
    raise exception 'Unknown invitation type.' using errcode = 'P0001';
  end if;

  if p_kind = 'email' then
    v_email := lower(btrim(coalesce(p_email, '')));
    if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'Enter a valid email address.' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.trip_members m join public.profiles p on p.id = m.user_id
      where m.trip_id = p_trip_id and p.email = v_email
    ) then
      raise exception 'This person is already in the trip.' using errcode = 'P0001';
    end if;
    -- One open invitation per address: a new one replaces the old one.
    update public.trip_invitations i set revoked_at = now()
    where i.trip_id = p_trip_id and i.invited_email = v_email and i.revoked_at is null and i.used_at is null;
  end if;

  v_expires := now() + case p_kind when 'code' then interval '3 days' else interval '14 days' end;

  -- Retry on the (astronomically unlikely) collision of a random code.
  for attempt in 1..5 loop
    v_secret := case p_kind when 'code' then private.generate_invitation_code() else private.generate_invitation_token() end;
    begin
      insert into public.trip_invitations (trip_id, kind, token_hash, invited_email, created_by, expires_at)
      values (p_trip_id, p_kind, extensions.digest(v_secret, 'sha256'), v_email, (select auth.uid()), v_expires)
      returning id into v_id;
      exit;
    exception when unique_violation then
      if attempt = 5 then raise; end if;
    end;
  end loop;

  -- The secret leaves the database exactly once, here. Only its hash is stored.
  return query select v_id, v_secret, v_expires;
end;
$$;

create function public.revoke_invitation(p_invitation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_trip_id uuid;
begin
  select i.trip_id into v_trip_id from public.trip_invitations i where i.id = p_invitation_id;
  if v_trip_id is null or not private.is_trip_owner(v_trip_id) then
    raise exception 'Only the trip owner can revoke invitations.' using errcode = 'P0001';
  end if;
  update public.trip_invitations set revoked_at = now() where id = p_invitation_id and revoked_at is null;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Invitee: preview and accept with a link token or code
-- Statuses: ok | already_member | invalid | archived | rate_limited
-- ─────────────────────────────────────────────────────────────────────────────
create function public.get_invitation_preview(p_secret text)
returns table (
  status text, trip_id uuid, trip_name text, destination text, start_date date, end_date date,
  inviter_name text, member_count integer
)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_inv public.trip_invitations;
  v_trip public.trips;
begin
  if v_uid is null then
    raise exception 'You need to be logged in.' using errcode = 'P0001';
  end if;
  if private.is_rate_limited(v_uid) then
    return query select 'rate_limited', null::uuid, null::text, null::text, null::date, null::date, null::text, null::integer;
    return;
  end if;

  v_inv := private.find_invitation(p_secret);
  if v_inv.id is null then
    insert into private.invitation_attempts (user_id) values (v_uid);
    return query select 'invalid', null::uuid, null::text, null::text, null::date, null::date, null::text, null::integer;
    return;
  end if;

  select * into v_trip from public.trips t where t.id = v_inv.trip_id;
  return query
    select
      case
        when exists (select 1 from public.trip_members m where m.trip_id = v_trip.id and m.user_id = v_uid) then 'already_member'
        when v_trip.status = 'archived' then 'archived'
        else 'ok'
      end,
      v_trip.id, v_trip.name, v_trip.destination, v_trip.start_date, v_trip.end_date,
      (select p.display_name from public.profiles p where p.id = v_inv.created_by),
      (select count(*)::integer from public.trip_members m where m.trip_id = v_trip.id);
end;
$$;

create function public.accept_invitation(p_secret text)
returns table (status text, trip_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_inv public.trip_invitations;
  v_status text;
begin
  if v_uid is null then
    raise exception 'You need to be logged in.' using errcode = 'P0001';
  end if;
  if private.is_rate_limited(v_uid) then
    return query select 'rate_limited', null::uuid;
    return;
  end if;

  v_inv := private.find_invitation(p_secret);
  if v_inv.id is null then
    insert into private.invitation_attempts (user_id) values (v_uid);
    return query select 'invalid', null::uuid;
    return;
  end if;

  if exists (select 1 from public.trip_members m where m.trip_id = v_inv.trip_id and m.user_id = v_uid) then
    return query select 'already_member', v_inv.trip_id;
    return;
  end if;
  if exists (select 1 from public.trips t where t.id = v_inv.trip_id and t.status = 'archived') then
    return query select 'archived', null::uuid;
    return;
  end if;

  insert into public.trip_members (trip_id, user_id, role) values (v_inv.trip_id, v_uid, 'member')
  on conflict (trip_id, user_id) do nothing;
  if v_inv.kind = 'email' then
    update public.trip_invitations set used_at = now(), used_by = v_uid where id = v_inv.id;
  end if;

  return query select 'ok', v_inv.trip_id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Invitee: email invitations waiting for the signed-in user
-- ─────────────────────────────────────────────────────────────────────────────
create function public.list_my_invitations()
returns table (
  invitation_id uuid, trip_id uuid, trip_name text, destination text, start_date date, end_date date,
  inviter_name text, expires_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select i.id, t.id, t.name, t.destination, t.start_date, t.end_date, p.display_name, i.expires_at
  from public.trip_invitations i
  join public.trips t on t.id = i.trip_id
  join public.profiles p on p.id = i.created_by
  where i.kind = 'email'
    and i.invited_email = private.current_email()
    and i.revoked_at is null and i.used_at is null and i.expires_at > now()
    and t.status = 'active'
    and not exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = (select auth.uid()))
  order by i.created_at desc;
$$;

create function public.accept_email_invitation(p_invitation_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.trip_invitations;
  v_uid uuid := (select auth.uid());
begin
  select i.* into v_inv from public.trip_invitations i
  join public.trips t on t.id = i.trip_id
  where i.id = p_invitation_id and i.kind = 'email'
    and i.invited_email = private.current_email()
    and i.revoked_at is null and i.used_at is null and i.expires_at > now()
    and t.status = 'active';
  if v_inv.id is null then
    raise exception 'This invitation is no longer valid. Ask the trip owner for a new one.' using errcode = 'P0001';
  end if;

  insert into public.trip_members (trip_id, user_id, role) values (v_inv.trip_id, v_uid, 'member')
  on conflict (trip_id, user_id) do nothing;
  update public.trip_invitations set used_at = now(), used_by = v_uid where id = v_inv.id;
  return v_inv.trip_id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Leaving and removing members
-- ─────────────────────────────────────────────────────────────────────────────
create function private.assert_member_removable(p_trip_id uuid, p_user_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.trips t where t.id = p_trip_id and t.status = 'archived') then
    raise exception 'Archived trips are read-only. Restore the trip first.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.trip_members m where m.trip_id = p_trip_id and m.user_id = p_user_id and m.role = 'owner') then
    raise exception 'The trip owner can''t leave or be removed.' using errcode = 'P0001';
  end if;
  -- Includes deleted expenses: they stay in the history and still reference the person.
  if exists (select 1 from public.expenses e where e.trip_id = p_trip_id and e.paid_by = p_user_id)
     or exists (select 1 from public.expense_splits s where s.trip_id = p_trip_id and s.user_id = p_user_id) then
    raise exception 'This person is part of expenses in this trip, so they can''t be removed. Their balance would be lost.'
      using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function private.assert_member_removable(uuid, uuid) from public, anon, authenticated;

create function public.remove_trip_member(p_trip_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_trip_owner(p_trip_id) then
    raise exception 'Only the trip owner can remove people.' using errcode = 'P0001';
  end if;
  perform private.assert_member_removable(p_trip_id, p_user_id);
  delete from public.trip_members where trip_id = p_trip_id and user_id = p_user_id;
end;
$$;

create function public.leave_trip(p_trip_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_trip_member(p_trip_id) then
    raise exception 'You are not a member of this trip.' using errcode = 'P0001';
  end if;
  perform private.assert_member_removable(p_trip_id, (select auth.uid()));
  delete from public.trip_members where trip_id = p_trip_id and user_id = (select auth.uid());
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Only signed-in users may call these functions.
-- ─────────────────────────────────────────────────────────────────────────────
revoke execute on function
  public.create_invitation(uuid, text, text),
  public.revoke_invitation(uuid),
  public.get_invitation_preview(text),
  public.accept_invitation(text),
  public.list_my_invitations(),
  public.accept_email_invitation(uuid),
  public.remove_trip_member(uuid, uuid),
  public.leave_trip(uuid)
from public, anon;

grant execute on function
  public.create_invitation(uuid, text, text),
  public.revoke_invitation(uuid),
  public.get_invitation_preview(text),
  public.accept_invitation(text),
  public.list_my_invitations(),
  public.accept_email_invitation(uuid),
  public.remove_trip_member(uuid, uuid),
  public.leave_trip(uuid)
to authenticated;
