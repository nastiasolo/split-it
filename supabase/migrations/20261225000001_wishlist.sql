-- Wishlist: one shared list of ideas (things to see or do) per trip.
--
-- Any member may add ideas and mark them done; only the author and the trip owner may edit or
-- delete them. RLS picks rows, not columns, so it can't express that: clients get read access
-- only, and every write goes through the functions below.
--
-- Errors meant for people are raised with SQLSTATE P0001 and an English message.

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  note text check (note is null or char_length(note) between 1 and 500),
  url text check (url is null or (char_length(url) <= 2000 and url ~* '^https?://[^[:space:]]+$')),
  -- References the profile, not the membership: having ideas must never stop someone leaving a trip.
  created_by uuid not null references public.profiles (id) on delete restrict,
  done_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index ideas_trip_created_idx on public.ideas (trip_id, created_at desc) where deleted_at is null;
create index ideas_created_by_idx on public.ideas (created_by);

create trigger ideas_set_updated_at before update on public.ideas
  for each row execute function public.set_updated_at();

create trigger ideas_require_active_trip before insert or update or delete on public.ideas
  for each row execute function public.enforce_trip_active();

-- ─────────────────────────────────────────────────────────────────────────────
-- Access: members read, nobody writes directly
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.ideas enable row level security;
revoke all on public.ideas from anon, authenticated;
grant select on public.ideas to authenticated;

-- Deliberately includes deleted ideas: Realtime checks this policy against the updated row,
-- so hiding them here would also hide the "it was deleted" signal. The app filters them out.
create policy "Members see their trips' ideas"
  on public.ideas for select to authenticated
  using (private.is_trip_member(trip_id));

-- ─────────────────────────────────────────────────────────────────────────────
-- Internal helpers
-- ─────────────────────────────────────────────────────────────────────────────
create function private.assert_trip_not_archived(p_trip_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.trips t where t.id = p_trip_id and t.status = 'archived') then
    raise exception 'Archived trips are read-only. Restore the trip to make changes.' using errcode = 'P0001';
  end if;
end;
$$;

-- Trims the typed text (empty optional fields become null) and checks it.
create function private.clean_idea(inout p_title text, inout p_note text, inout p_url text)
language plpgsql immutable set search_path = '' as $$
begin
  p_title := btrim(coalesce(p_title, ''), E' \t\r\n');
  p_note := nullif(btrim(p_note, E' \t\r\n'), '');
  p_url := nullif(btrim(p_url, E' \t\r\n'), '');
  if p_title = '' then
    raise exception 'Give the idea a title.' using errcode = 'P0001';
  end if;
  if char_length(p_title) > 120 then
    raise exception 'Use at most 120 characters for the title.' using errcode = 'P0001';
  end if;
  if char_length(p_note) > 500 then
    raise exception 'Use at most 500 characters for the note.' using errcode = 'P0001';
  end if;
  if char_length(p_url) > 2000 then
    raise exception 'This link is too long.' using errcode = 'P0001';
  end if;
  if p_url !~* '^https?://[^[:space:]]+$' then
    raise exception 'Enter a web link that starts with http:// or https://.' using errcode = 'P0001';
  end if;
end;
$$;

-- Locks an idea the caller may change, or raises. p_manage: also require author or trip owner.
create function private.lock_idea(p_idea_id uuid, p_manage boolean) returns public.ideas
language plpgsql security definer set search_path = '' as $$
declare
  v_idea public.ideas;
begin
  select * into v_idea from public.ideas i where i.id = p_idea_id for update;
  -- Missing and not-a-member look the same, so ids can't be probed.
  if v_idea.id is null or not private.is_trip_member(v_idea.trip_id) then
    raise exception 'This idea doesn''t exist or you don''t have access to it.' using errcode = 'P0001';
  end if;
  if v_idea.deleted_at is not null then
    raise exception 'This idea has been deleted.' using errcode = 'P0001';
  end if;
  if p_manage and v_idea.created_by <> (select auth.uid()) and not private.is_trip_owner(v_idea.trip_id) then
    raise exception 'Only the person who added this idea or the trip owner can change it.' using errcode = 'P0001';
  end if;
  perform private.assert_trip_not_archived(v_idea.trip_id);
  return v_idea;
end;
$$;

revoke all on function
  private.assert_trip_not_archived(uuid),
  private.clean_idea(text, text, text),
  private.lock_idea(uuid, boolean)
from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Public RPCs
-- ─────────────────────────────────────────────────────────────────────────────
create function public.create_idea(p_trip_id uuid, p_title text, p_note text default null, p_url text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_clean record;
  v_id uuid;
begin
  if not private.is_trip_member(p_trip_id) then
    raise exception 'This trip doesn''t exist or you don''t have access to it.' using errcode = 'P0001';
  end if;
  perform private.assert_trip_not_archived(p_trip_id);
  select * into v_clean from private.clean_idea(p_title, p_note, p_url);

  insert into public.ideas (trip_id, title, note, url, created_by)
  values (p_trip_id, v_clean.p_title, v_clean.p_note, v_clean.p_url, (select auth.uid()))
  returning id into v_id;
  return v_id;
end;
$$;

-- The last save wins: only the author and the owner can edit, so there is no version check.
create function public.update_idea(p_idea_id uuid, p_title text, p_note text default null, p_url text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_clean record;
begin
  perform private.lock_idea(p_idea_id, true);
  select * into v_clean from private.clean_idea(p_title, p_note, p_url);
  update public.ideas set title = v_clean.p_title, note = v_clean.p_note, url = v_clean.p_url where id = p_idea_id;
end;
$$;

-- Takes the wanted state rather than toggling, so two people tapping at once agree.
create function public.set_idea_done(p_idea_id uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_idea(p_idea_id, false);
  if p_done is null then
    raise exception 'Choose whether the idea is done.' using errcode = 'P0001';
  end if;
  update public.ideas set done_at = case when p_done then now() end
  where id = p_idea_id and (done_at is not null) <> p_done;
end;
$$;

-- Soft delete: a removed row would send a Realtime event without its trip_id, which the
-- app's per-trip subscription can't match.
create function public.delete_idea(p_idea_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_idea(p_idea_id, true);
  update public.ideas set deleted_at = now() where id = p_idea_id;
end;
$$;

revoke execute on function
  public.create_idea(uuid, text, text, text),
  public.update_idea(uuid, text, text, text),
  public.set_idea_done(uuid, boolean),
  public.delete_idea(uuid)
from public, anon;
grant execute on function
  public.create_idea(uuid, text, text, text),
  public.update_idea(uuid, text, text, text),
  public.set_idea_done(uuid, boolean),
  public.delete_idea(uuid)
to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Live updates
-- ─────────────────────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.ideas;
