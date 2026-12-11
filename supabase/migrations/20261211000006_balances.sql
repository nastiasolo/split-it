-- Balances, calculated from the stored expense rows (deleted expenses excluded).
--
-- These are SECURITY INVOKER functions: they run with the caller's own rights, so Row Level
-- Security applies to every row they read. Someone who isn't a member of a trip simply gets
-- no rows — there is no separate access check to get wrong.
--
-- Amounts are in the trip's base currency, minor units:
--   paid = Σ base_amount_minor of expenses they paid
--   owed = Σ base_share_minor of their splits
--   net  = paid − owed   (> 0 gets money back, < 0 owes money)
-- Because every expense's base shares add up to its base amount, nets always sum to 0.

create function public.get_trip_balances(p_trip_id uuid)
returns table (user_id uuid, paid_minor bigint, owed_minor bigint, net_minor bigint)
language sql stable security invoker set search_path = '' as $$
  with live as (
    select e.id, e.paid_by, e.base_amount_minor
    from public.expenses e
    where e.trip_id = p_trip_id and e.deleted_at is null
  ),
  paid as (
    select l.paid_by as uid, sum(l.base_amount_minor) as amount from live l group by l.paid_by
  ),
  owed as (
    select s.user_id as uid, sum(s.base_share_minor) as amount
    from public.expense_splits s join live l on l.id = s.expense_id
    group by s.user_id
  ),
  people as (
    -- Every member (even without expenses), plus anyone who appears in an expense.
    select m.user_id as uid from public.trip_members m where m.trip_id = p_trip_id
    union select uid from paid
    union select uid from owed
  )
  select p.uid,
         coalesce(pd.amount, 0)::bigint,
         coalesce(ow.amount, 0)::bigint,
         (coalesce(pd.amount, 0) - coalesce(ow.amount, 0))::bigint
  from people p
  left join paid pd on pd.uid = p.uid
  left join owed ow on ow.uid = p.uid
  order by p.uid;
$$;

-- One row per trip the caller belongs to: totals for the dashboard without downloading
-- every expense of every trip.
create function public.get_my_trip_summaries()
returns table (trip_id uuid, expense_count integer, total_minor bigint, my_net_minor bigint)
language sql stable security invoker set search_path = '' as $$
  with mine as (
    select m.trip_id from public.trip_members m where m.user_id = (select auth.uid())
  ),
  live as (
    select e.id, e.trip_id, e.paid_by, e.base_amount_minor
    from public.expenses e join mine on mine.trip_id = e.trip_id
    where e.deleted_at is null
  ),
  totals as (
    select l.trip_id,
           count(*)::integer as expense_count,
           sum(l.base_amount_minor) as total,
           coalesce(sum(l.base_amount_minor) filter (where l.paid_by = (select auth.uid())), 0) as paid
    from live l group by l.trip_id
  ),
  owed as (
    select l.trip_id, sum(s.base_share_minor) as amount
    from public.expense_splits s join live l on l.id = s.expense_id
    where s.user_id = (select auth.uid())
    group by l.trip_id
  )
  select mine.trip_id,
         coalesce(t.expense_count, 0),
         coalesce(t.total, 0)::bigint,
         (coalesce(t.paid, 0) - coalesce(o.amount, 0))::bigint
  from mine
  left join totals t on t.trip_id = mine.trip_id
  left join owed o on o.trip_id = mine.trip_id;
$$;

revoke execute on function public.get_trip_balances(uuid), public.get_my_trip_summaries() from public, anon;
grant execute on function public.get_trip_balances(uuid), public.get_my_trip_summaries() to authenticated;
