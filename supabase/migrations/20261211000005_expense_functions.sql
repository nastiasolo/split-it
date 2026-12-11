-- Expenses: create, edit and delete through server-side functions only.
--
-- The client sends what the person typed (amount, currency, rate, who paid, who shares).
-- Everything derived — the converted amount and every per-person share in both currencies —
-- is calculated HERE, with the same integer rules as src/lib/money (verified by shared test
-- vectors). Clients can't write expenses, splits or the audit log directly (security migration).
--
-- Errors meant for people are raised with SQLSTATE P0001 and an English message.

-- ─────────────────────────────────────────────────────────────────────────────
-- Money maths (pure, mirrors src/lib/money)
-- ─────────────────────────────────────────────────────────────────────────────

-- Integer division rounding half away from zero (= TypeScript divRoundHalfAwayFromZero).
-- Uses div/mod on integers only: numeric division can round at an intermediate scale.
create function private.div_round_half_away(p_num numeric, p_den numeric) returns numeric
language sql immutable strict set search_path = '' as $$
  select sign(p_num) * (div(abs(p_num), p_den) + case when 2 * mod(abs(p_num), p_den) >= p_den then 1 else 0 end);
$$;

-- base_minor = round(amount_minor × rate × 10^(to_units − from_units)), computed exactly:
-- the rate (numeric(20,10)) is scaled to an integer first (= TypeScript convertMinor).
create function private.convert_minor(p_amount bigint, p_from_units integer, p_to_units integer, p_rate numeric)
returns numeric
language sql immutable strict set search_path = '' as $$
  select private.div_round_half_away(
    p_amount::numeric * (p_rate * 10000000000) * (10::numeric ^ p_to_units),
    10000000000::numeric * (10::numeric ^ p_from_units)
  );
$$;

-- Largest-remainder allocation (= TypeScript allocate): parts always sum to p_total;
-- leftover units go to the largest remainders, ties broken by key in byte order
-- (the same order as JavaScript string comparison for UUIDs and ASCII keys).
create function private.allocate(p_total bigint, p_keys text[], p_weights bigint[])
returns table (key text, amount bigint)
language sql immutable strict set search_path = '' as $$
  with parts as (
    select k.key, k.weight, k.ord
    from unnest(p_keys, p_weights) with ordinality as k(key, weight, ord)
  ),
  total as (select sum(weight)::numeric as weight_sum from parts),
  shares as (
    select p.key, p.ord,
           div(p_total::numeric * p.weight, t.weight_sum) as base,
           mod(p_total::numeric * p.weight, t.weight_sum) as remainder
    from parts p cross join total t
  ),
  leftover as (select p_total - sum(base) as units from shares),
  ranked as (
    select s.*, row_number() over (order by s.remainder desc, s.key collate "C") as rank
    from shares s
  )
  select r.key, (r.base + case when r.rank <= l.units then 1 else 0 end)::bigint
  from ranked r cross join leftover l
  order by r.ord;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Snapshot for the audit log. Money as strings: JSON numbers lose precision in browsers.
-- ─────────────────────────────────────────────────────────────────────────────
create function private.expense_snapshot(p_expense_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'paid_by', e.paid_by,
    'amount_minor', e.amount_minor::text,
    'currency', e.currency,
    'exchange_rate', e.exchange_rate::text,
    'rate_source', e.rate_source,
    'rate_date', e.rate_date,
    'base_currency', e.base_currency,
    'base_amount_minor', e.base_amount_minor::text,
    'split_method', e.split_method,
    'category', e.category,
    'comment', e.comment,
    'expense_date', e.expense_date,
    'version', e.version,
    'splits', coalesce((
      select jsonb_agg(jsonb_build_object(
               'user_id', s.user_id,
               'share_minor', s.share_minor::text,
               'base_share_minor', s.base_share_minor::text
             ) order by s.user_id)
      from public.expense_splits s where s.expense_id = e.id
    ), '[]'::jsonb)
  )
  from public.expenses e where e.id = p_expense_id;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Validation + calculation shared by create and update.
-- Returns the canonical values to store, or raises a P0001 error.
-- ─────────────────────────────────────────────────────────────────────────────
create function private.prepare_expense(
  p_trip_id uuid,
  p_paid_by uuid,
  p_amount_minor bigint,
  p_currency text,
  p_exchange_rate numeric,
  p_rate_source text,
  p_rate_date date,
  p_split_method text,
  p_participants uuid[],
  p_shares bigint[],
  p_category text,
  p_comment text,
  p_expense_date date
)
returns table (
  currency char(3), exchange_rate numeric, rate_source text, rate_date date, base_currency char(3),
  base_amount_minor bigint, category text, comment text, user_id uuid, share_minor bigint, base_share_minor bigint
)
language plpgsql stable set search_path = '' as $$
#variable_conflict use_column
declare
  v_trip public.trips;
  v_from_units integer;
  v_to_units integer;
  v_currency char(3) := upper(btrim(coalesce(p_currency, '')));
  v_rate numeric := p_exchange_rate;
  v_source text := p_rate_source;
  v_rate_date date := p_rate_date;
  v_shares bigint[];
  v_base numeric;
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_n integer := coalesce(cardinality(p_participants), 0);
begin
  select * into v_trip from public.trips t where t.id = p_trip_id;
  if v_trip.id is null or not private.is_trip_member(p_trip_id) then
    raise exception 'This trip doesn''t exist or you don''t have access to it.' using errcode = 'P0001';
  end if;
  if v_trip.status = 'archived' then
    raise exception 'Archived trips are read-only. Restore the trip to make changes.' using errcode = 'P0001';
  end if;

  -- Amount and currency
  select c.minor_units into v_from_units from public.currencies c where c.code = v_currency;
  if v_from_units is null then
    raise exception 'Choose a supported currency.' using errcode = 'P0001';
  end if;
  select c.minor_units into v_to_units from public.currencies c where c.code = v_trip.base_currency;
  if p_amount_minor is null or p_amount_minor <= 0 then
    raise exception 'The amount must be greater than 0.' using errcode = 'P0001';
  end if;
  -- Same limit as the app: at most 12 digits before the decimal point.
  if p_amount_minor >= 10::numeric ^ (12 + v_from_units) then
    raise exception 'This amount is too large.' using errcode = 'P0001';
  end if;

  -- Exchange rate
  if v_currency = v_trip.base_currency then
    if v_rate is distinct from 1 and v_rate is not null then
      raise exception 'The exchange rate must be 1 when the expense is in the base currency.' using errcode = 'P0001';
    end if;
    v_rate := 1; v_source := 'same'; v_rate_date := null;
  else
    if v_source is null or v_source not in ('auto', 'manual') then
      raise exception 'Choose how the exchange rate was set.' using errcode = 'P0001';
    end if;
    if v_rate is null or v_rate <= 0 then
      raise exception 'The exchange rate must be greater than 0.' using errcode = 'P0001';
    end if;
    if scale(v_rate) > 10 or v_rate >= 10000000000 then
      raise exception 'Use a rate below 10,000,000,000 with at most 10 decimal places.' using errcode = 'P0001';
    end if;
  end if;

  -- Date, category, comment
  if p_expense_date is null or p_expense_date < date '2000-01-01' or p_expense_date > current_date + 366 then
    raise exception 'Choose a valid date for the expense.' using errcode = 'P0001';
  end if;
  if p_category is not null
     and p_category not in ('accommodation', 'food_drinks', 'transport', 'activities', 'shopping', 'other') then
    raise exception 'Choose a valid category.' using errcode = 'P0001';
  end if;
  if char_length(v_comment) > 500 then
    raise exception 'The comment can be at most 500 characters.' using errcode = 'P0001';
  end if;

  -- People
  if not exists (select 1 from public.trip_members m where m.trip_id = p_trip_id and m.user_id = p_paid_by) then
    raise exception 'The person who paid must be a member of this trip.' using errcode = 'P0001';
  end if;
  if v_n = 0 then
    raise exception 'Choose at least one person to share the expense.' using errcode = 'P0001';
  end if;
  if (select count(distinct x) from unnest(p_participants) x) <> v_n or array_position(p_participants, null) is not null then
    raise exception 'Each person can only appear once in a split.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(p_participants) x
    where not exists (select 1 from public.trip_members m where m.trip_id = p_trip_id and m.user_id = x)
  ) then
    raise exception 'Everyone in the split must be a member of this trip.' using errcode = 'P0001';
  end if;

  -- Shares in the original currency
  if p_split_method = 'equal' then
    if p_shares is not null then
      raise exception 'An equal split doesn''t take custom shares.' using errcode = 'P0001';
    end if;
    v_shares := array(
      select a.amount
      from unnest(p_participants) with ordinality as u(uid, ord)
      join private.allocate(p_amount_minor, p_participants::text[], array_fill(1::bigint, array[v_n])) a
        on a.key = u.uid::text
      order by u.ord
    );
  elsif p_split_method = 'custom' then
    if coalesce(cardinality(p_shares), 0) <> v_n or array_position(p_shares, null) is not null then
      raise exception 'Enter a share for each person in the split.' using errcode = 'P0001';
    end if;
    if exists (select 1 from unnest(p_shares) s where s < 0) then
      raise exception 'Shares cannot be negative.' using errcode = 'P0001';
    end if;
    if (select sum(s) from unnest(p_shares) s) = 0 then
      raise exception 'At least one share must be greater than 0.' using errcode = 'P0001';
    end if;
    if (select sum(s) from unnest(p_shares) s) <> p_amount_minor then
      raise exception 'The shares must add up exactly to the total.' using errcode = 'P0001';
    end if;
    v_shares := p_shares;
  else
    raise exception 'Choose how to split the expense.' using errcode = 'P0001';
  end if;

  -- Convert the total once, then divide it in proportion to the original shares.
  v_base := private.convert_minor(p_amount_minor, v_from_units, v_to_units, v_rate);
  if v_base <= 0 then
    raise exception 'This amount is too small to convert to the base currency.' using errcode = 'P0001';
  end if;
  if v_base > 9000000000000000000 then
    raise exception 'This amount is too large.' using errcode = 'P0001';
  end if;

  return query
    select v_currency, v_rate, v_source, v_rate_date, v_trip.base_currency, v_base::bigint,
           p_category, v_comment, p.uid, p.share, b.amount
    from unnest(p_participants, v_shares) with ordinality as p(uid, share, ord)
    join (
      select al.key, al.amount
      from private.allocate(v_base::bigint, p_participants::text[], v_shares) al
    ) b on b.key = p.uid::text
    order by p.ord;
end;
$$;

revoke all on function
  private.div_round_half_away(numeric, numeric),
  private.convert_minor(bigint, integer, integer, numeric),
  private.allocate(bigint, text[], bigint[]),
  private.expense_snapshot(uuid),
  private.prepare_expense(uuid, uuid, bigint, text, numeric, text, date, text, uuid[], bigint[], text, text, date)
from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Public RPCs
-- ─────────────────────────────────────────────────────────────────────────────

-- Creates an expense with its splits and a 'create' audit entry. Returns the new id.
-- p_shares: null for an equal split; for a custom split, one share per participant
-- (same order), in minor units of the expense's currency.
create function public.create_expense(
  p_trip_id uuid,
  p_paid_by uuid,
  p_amount_minor bigint,
  p_currency text,
  p_exchange_rate numeric,
  p_rate_source text,
  p_rate_date date,
  p_split_method text,
  p_participants uuid[],
  p_shares bigint[],
  p_category text,
  p_comment text,
  p_expense_date date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
  v_uid uuid := (select auth.uid());
begin
  -- One statement: validate + calculate once (prep), write the expense, then its splits.
  -- (Foreign keys are checked at the end of the statement, after both inserts.)
  with prep as (
    select * from private.prepare_expense(p_trip_id, p_paid_by, p_amount_minor, p_currency, p_exchange_rate,
      p_rate_source, p_rate_date, p_split_method, p_participants, p_shares, p_category, p_comment, p_expense_date)
  ),
  new_expense as (
    insert into public.expenses (
      id, trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, rate_date, base_currency,
      base_amount_minor, split_method, category, comment, expense_date, created_by
    )
    select v_id, p_trip_id, p_paid_by, p_amount_minor, p.currency, p.exchange_rate, p.rate_source, p.rate_date,
           p.base_currency, p.base_amount_minor, p_split_method, p.category, p.comment, p_expense_date, v_uid
    from prep p limit 1
  )
  insert into public.expense_splits (expense_id, trip_id, user_id, share_minor, base_share_minor)
  select v_id, p_trip_id, p.user_id, p.share_minor, p.base_share_minor from prep p;

  insert into public.expense_audit_log (expense_id, trip_id, changed_by, action, new_values)
  values (v_id, p_trip_id, v_uid, 'create', private.expense_snapshot(v_id));
  return v_id;
end;
$$;

-- Edits an expense. p_expected_version must be the version the person was looking at:
-- if someone else saved in between, the edit is refused instead of silently overwriting theirs.
create function public.update_expense(
  p_expense_id uuid,
  p_expected_version integer,
  p_paid_by uuid,
  p_amount_minor bigint,
  p_currency text,
  p_exchange_rate numeric,
  p_rate_source text,
  p_rate_date date,
  p_split_method text,
  p_participants uuid[],
  p_shares bigint[],
  p_category text,
  p_comment text,
  p_expense_date date
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_expense public.expenses;
  v_old jsonb;
begin
  -- Lock the row so two simultaneous edits are serialised.
  select * into v_expense from public.expenses e where e.id = p_expense_id for update;
  if v_expense.id is null or not private.is_trip_member(v_expense.trip_id) then
    raise exception 'This expense doesn''t exist or you don''t have access to it.' using errcode = 'P0001';
  end if;
  if v_expense.deleted_at is not null then
    raise exception 'This expense has been deleted.' using errcode = 'P0001';
  end if;
  if v_expense.version <> p_expected_version then
    raise exception 'This expense was changed by someone else. Reload to see the latest version.' using errcode = 'P0001';
  end if;

  v_old := private.expense_snapshot(p_expense_id);

  -- Old splits go first (separate statement, so the new rows don't collide with them).
  -- If validation below fails, the whole call is rolled back, including this delete.
  delete from public.expense_splits s where s.expense_id = p_expense_id;

  with prep as (
    select * from private.prepare_expense(v_expense.trip_id, p_paid_by, p_amount_minor, p_currency, p_exchange_rate,
      p_rate_source, p_rate_date, p_split_method, p_participants, p_shares, p_category, p_comment, p_expense_date)
  ),
  changed as (
    update public.expenses e set
      paid_by = p_paid_by,
      amount_minor = p_amount_minor,
      currency = p.currency,
      exchange_rate = p.exchange_rate,
      rate_source = p.rate_source,
      rate_date = p.rate_date,
      base_currency = p.base_currency,
      base_amount_minor = p.base_amount_minor,
      split_method = p_split_method,
      category = p.category,
      comment = p.comment,
      expense_date = p_expense_date,
      version = e.version + 1
    from (select * from prep limit 1) p
    where e.id = p_expense_id
  )
  insert into public.expense_splits (expense_id, trip_id, user_id, share_minor, base_share_minor)
  select p_expense_id, v_expense.trip_id, p.user_id, p.share_minor, p.base_share_minor from prep p;

  insert into public.expense_audit_log (expense_id, trip_id, changed_by, action, old_values, new_values)
  values (p_expense_id, v_expense.trip_id, (select auth.uid()), 'update', v_old, private.expense_snapshot(p_expense_id));
end;
$$;

-- Soft-deletes an expense: it disappears from lists and balances but stays in the history.
create function public.delete_expense(p_expense_id uuid, p_expected_version integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_expense public.expenses;
  v_uid uuid := (select auth.uid());
begin
  select * into v_expense from public.expenses e where e.id = p_expense_id for update;
  if v_expense.id is null or not private.is_trip_member(v_expense.trip_id) then
    raise exception 'This expense doesn''t exist or you don''t have access to it.' using errcode = 'P0001';
  end if;
  if v_expense.deleted_at is not null then
    raise exception 'This expense has already been deleted.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.trips t where t.id = v_expense.trip_id and t.status = 'archived') then
    raise exception 'Archived trips are read-only. Restore the trip to make changes.' using errcode = 'P0001';
  end if;
  if v_expense.version <> p_expected_version then
    raise exception 'This expense was changed by someone else. Reload to see the latest version.' using errcode = 'P0001';
  end if;

  update public.expenses set deleted_at = now(), deleted_by = v_uid, version = version + 1 where id = p_expense_id;
  insert into public.expense_audit_log (expense_id, trip_id, changed_by, action, old_values)
  values (p_expense_id, v_expense.trip_id, v_uid, 'delete', private.expense_snapshot(p_expense_id));
end;
$$;

revoke execute on function
  public.create_expense(uuid, uuid, bigint, text, numeric, text, date, text, uuid[], bigint[], text, text, date),
  public.update_expense(uuid, integer, uuid, bigint, text, numeric, text, date, text, uuid[], bigint[], text, text, date),
  public.delete_expense(uuid, integer)
from public, anon;
grant execute on function
  public.create_expense(uuid, uuid, bigint, text, numeric, text, date, text, uuid[], bigint[], text, text, date),
  public.update_expense(uuid, integer, uuid, bigint, text, numeric, text, date, text, uuid[], bigint[], text, text, date),
  public.delete_expense(uuid, integer)
to authenticated;
