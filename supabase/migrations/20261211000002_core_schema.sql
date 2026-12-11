-- Core schema: profiles, trips, members, invitations, expenses, splits, audit log.
-- Money is bigint minor units; exchange rates numeric(20,10). No floating point anywhere.

create extension if not exists citext with schema extensions;

-- ─────────────────────────────────────────────────────────────────────────────
-- Shared trigger: keep updated_at current
-- ─────────────────────────────────────────────────────────────────────────────
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- profiles: one row per auth user, created automatically on sign-up
-- ─────────────────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email extensions.citext not null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.email is 'Copied from auth.users. Visible only to the user themself (column privileges).';

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Creates the profile when a user signs up. Default display name: the part of the email before "@".
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  default_name text := left(btrim(split_part(coalesce(new.email, ''), '@', 1)), 50);
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, coalesce(new.email, ''), coalesce(nullif(default_name, ''), 'Traveller'));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keeps profiles.email in sync when a user changes their email.
create function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ─────────────────────────────────────────────────────────────────────────────
-- trips
-- ─────────────────────────────────────────────────────────────────────────────
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  destination text check (destination is null or char_length(btrim(destination)) between 1 and 80),
  start_date date not null,
  end_date date not null,
  base_currency char(3) not null references public.currencies (code),
  status text not null default 'active' check (status in ('active', 'archived')),
  -- Defaults to the caller; clients are not granted this column, so it cannot be spoofed.
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_dates_valid check (end_date >= start_date)
);

create index trips_created_by_idx on public.trips (created_by);

create trigger trips_set_updated_at before update on public.trips
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- trip_members
-- ─────────────────────────────────────────────────────────────────────────────
create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  -- No duplicate memberships. Also the target of the composite FKs below.
  constraint trip_members_trip_user_unique unique (trip_id, user_id)
);

-- Exactly one owner per trip.
create unique index trip_members_one_owner_idx on public.trip_members (trip_id) where role = 'owner';
create index trip_members_user_id_idx on public.trip_members (user_id);

-- The creator becomes the owner in the same transaction as the trip insert.
create function public.add_trip_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.trip_members (trip_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger trips_add_owner after insert on public.trips
  for each row execute function public.add_trip_owner();

-- ─────────────────────────────────────────────────────────────────────────────
-- trip_invitations (secrets are never stored, only their SHA-256 hash)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.trip_invitations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  kind text not null check (kind in ('link', 'code', 'email')),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  invited_email extensions.citext,
  created_by uuid not null references public.profiles (id) on delete restrict,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  used_at timestamptz,
  used_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint trip_invitations_email_iff_kind check ((kind = 'email') = (invited_email is not null)),
  constraint trip_invitations_expiry_after_creation check (expires_at > created_at),
  constraint trip_invitations_used_pair check ((used_at is null) = (used_by is null))
);

create index trip_invitations_trip_id_idx on public.trip_invitations (trip_id);
create index trip_invitations_email_idx on public.trip_invitations (invited_email) where invited_email is not null;

-- ─────────────────────────────────────────────────────────────────────────────
-- expenses
-- ─────────────────────────────────────────────────────────────────────────────
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  paid_by uuid not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null references public.currencies (code),
  exchange_rate numeric(20, 10) not null check (exchange_rate > 0),
  rate_source text not null check (rate_source in ('auto', 'manual', 'same')),
  rate_date date,
  base_currency char(3) not null references public.currencies (code),
  base_amount_minor bigint not null check (base_amount_minor > 0),
  split_method text not null check (split_method in ('equal', 'custom')),
  category text check (
    category is null
    or category in ('accommodation', 'food_drinks', 'transport', 'activities', 'shopping', 'other')
  ),
  comment text check (comment is null or char_length(comment) <= 500),
  expense_date date not null,
  created_by uuid not null references public.profiles (id) on delete restrict,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete restrict,
  -- The payer must be a member of THIS trip — enforced by the database, not only by code.
  constraint expenses_payer_is_member foreign key (trip_id, paid_by)
    references public.trip_members (trip_id, user_id),
  -- Target for the composite FK from expense_splits.
  constraint expenses_id_trip_unique unique (id, trip_id),
  constraint expenses_same_currency_rule check ((currency = base_currency) = (rate_source = 'same')),
  constraint expenses_same_currency_rate_is_one check (rate_source <> 'same' or exchange_rate = 1),
  constraint expenses_deleted_pair check ((deleted_at is null) = (deleted_by is null))
);

create index expenses_trip_date_idx on public.expenses (trip_id, expense_date desc) where deleted_at is null;
create index expenses_trip_paid_by_idx on public.expenses (trip_id, paid_by);

create trigger expenses_set_updated_at before update on public.expenses
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- expense_splits (one row per person included in an expense)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.expense_splits (
  expense_id uuid not null,
  trip_id uuid not null,
  user_id uuid not null,
  share_minor bigint not null check (share_minor >= 0),
  base_share_minor bigint not null check (base_share_minor >= 0),
  primary key (expense_id, user_id),
  constraint expense_splits_expense_fk foreign key (expense_id, trip_id)
    references public.expenses (id, trip_id) on delete cascade,
  -- Only members of the expense's trip can be in its split.
  constraint expense_splits_user_is_member foreign key (trip_id, user_id)
    references public.trip_members (trip_id, user_id)
);

create index expense_splits_trip_user_idx on public.expense_splits (trip_id, user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- expense_audit_log (append-only; written only by server-side functions)
-- ─────────────────────────────────────────────────────────────────────────────
create table public.expense_audit_log (
  id bigint generated always as identity primary key,
  expense_id uuid not null, -- no FK on purpose: the log outlives anything it describes
  trip_id uuid not null references public.trips (id) on delete cascade,
  changed_by uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('create', 'update', 'delete')),
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now(),
  constraint expense_audit_log_values_match_action check (
    (action = 'create' and old_values is null and new_values is not null)
    or (action = 'update' and old_values is not null and new_values is not null)
    or (action = 'delete' and old_values is not null)
  )
);

create index expense_audit_log_trip_idx on public.expense_audit_log (trip_id, created_at desc);
create index expense_audit_log_expense_idx on public.expense_audit_log (expense_id, created_at desc);

-- ─────────────────────────────────────────────────────────────────────────────
-- Business rules enforced for EVERY caller (including server-side functions)
-- ─────────────────────────────────────────────────────────────────────────────

-- Trips: archived trips are read-only except for restoring them; the base currency
-- can only change while the trip has no expenses (historical conversions are never redone).
create function public.enforce_trip_rules() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'The trip creator cannot be changed.' using errcode = '42501';
  end if;

  if old.status = 'archived'
     and (new.name, new.destination, new.start_date, new.end_date, new.base_currency)
         is distinct from (old.name, old.destination, old.start_date, old.end_date, old.base_currency) then
    raise exception 'Archived trips are read-only. Restore the trip to make changes.' using errcode = '42501';
  end if;

  if new.base_currency is distinct from old.base_currency
     and exists (select 1 from public.expenses e where e.trip_id = old.id) then
    raise exception 'The base currency cannot be changed after expenses have been added.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger trips_enforce_rules before update on public.trips
  for each row execute function public.enforce_trip_rules();

-- Expenses and splits cannot be added, changed or removed in archived trips.
create function public.enforce_trip_active() returns trigger
language plpgsql set search_path = '' as $$
declare
  target_trip uuid := coalesce(new.trip_id, old.trip_id);
begin
  if exists (select 1 from public.trips t where t.id = target_trip and t.status = 'archived') then
    raise exception 'Archived trips are read-only. Restore the trip to make changes.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger expenses_require_active_trip before insert or update or delete on public.expenses
  for each row execute function public.enforce_trip_active();

create trigger expense_splits_require_active_trip before insert or update or delete on public.expense_splits
  for each row execute function public.enforce_trip_active();
