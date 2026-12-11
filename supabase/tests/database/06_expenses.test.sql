-- Phase 6: creating, editing and deleting expenses through the RPCs.
begin;
\ir ../helpers/setup.psql
select no_plan();
select tests.seed_two_trips();
-- Fixture: Alice (a) owns Trip A (DKK) with member Bob (b). Carol (c) owns Trip C. Dave (d) has no trips.

create temp table ids (name text primary key, id uuid);
grant all on ids to authenticated;

-- ── Create: the server calculates everything ─────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');

-- 450.00 THB at 0.1950 → 87.75 DKK, split equally between Alice and Bob.
insert into ids select 'thb', public.create_expense(
  'aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 45000, 'thb', 0.195, 'auto',
  '2026-11-03', 'equal', array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a']::uuid[],
  null, 'food_drinks', '  Pad thai  ', '2026-11-03');

select results_eq(
  $$ select currency::text, exchange_rate, rate_source, base_currency::text, base_amount_minor, comment, created_by, version
     from public.expenses where id = (select id from ids where name = 'thb') $$,
  $$ values ('THB', 0.1950000000::numeric, 'auto', 'DKK', 8775::bigint, 'Pad thai', '00000000-0000-0000-0000-00000000000b'::uuid, 1) $$,
  'create_expense stores the converted amount, normalised currency and trimmed comment'
);
select results_eq(
  $$ select user_id, share_minor, base_share_minor from public.expense_splits
     where expense_id = (select id from ids where name = 'thb') order by user_id $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 22500::bigint, 4388::bigint),
            ('00000000-0000-0000-0000-00000000000b'::uuid, 22500::bigint, 4387::bigint) $$,
  'shares are split by the server; the leftover øre goes to the lowest user id (same as the app)'
);
select is(
  (select new_values->>'base_amount_minor' from public.expense_audit_log
   where expense_id = (select id from ids where name = 'thb') and action = 'create'),
  '8775', 'creating writes a create entry to the audit log (money as text)'
);

-- Same currency: the rate is forced to 1 / 'same', whatever the client sent as source.
insert into ids select 'dkk', public.create_expense(
  'aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 10000, 'DKK', 1, 'manual', '2026-11-03',
  'custom', array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[],
  array[2500, 7500]::bigint[], null, '', '2026-11-04');
select results_eq(
  $$ select exchange_rate, rate_source, rate_date, comment from public.expenses where id = (select id from ids where name = 'dkk') $$,
  $$ values (1::numeric, 'same', null::date, null::text) $$,
  'base-currency expenses always store rate 1, source same, no rate date; empty comment becomes null'
);
select results_eq(
  $$ select share_minor, base_share_minor from public.expense_splits where expense_id = (select id from ids where name = 'dkk') order by user_id $$,
  $$ values (2500::bigint, 2500::bigint), (7500::bigint, 7500::bigint) $$,
  'custom shares are stored as entered'
);

-- ── Create: validation ───────────────────────────────────────────────────
prepare create_with(bigint, text, numeric, text, uuid, uuid[], text, bigint[]) as
  select public.create_expense('aaaaaaaa-0000-0000-0000-000000000001', $5, $1, $2, $3, $4, null, $7, $6, $8, null, null, '2026-11-03');

select throws_ok($$ execute create_with(0, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'The amount must be greater than 0.', 'zero amounts are rejected');
select throws_ok($$ execute create_with(100, 'XYZ', 1, 'auto', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'Choose a supported currency.', 'unknown currencies are rejected');
select throws_ok($$ execute create_with(100, 'DKK', 2, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'The exchange rate must be 1 when the expense is in the base currency.', 'base currency with rate ≠ 1 is rejected');
select throws_ok($$ execute create_with(100, 'EUR', 0, 'manual', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'The exchange rate must be greater than 0.', 'a zero rate is rejected');
select throws_ok($$ execute create_with(100, 'EUR', 7.46, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'Choose how the exchange rate was set.', 'a foreign currency needs an auto or manual rate');
select throws_ok($$ execute create_with(100, 'EUR', 0.00000000001, 'manual', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'Use a rate below 10,000,000,000 with at most 10 decimal places.', 'rates with more than 10 decimals are rejected (not silently rounded)');
select throws_ok($$ execute create_with(1, 'IDR', 0.0000001, 'manual', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'This amount is too small to convert to the base currency.', 'amounts that convert to 0 are rejected');
select throws_ok($$ execute create_with(100000000000000, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'This amount is too large.', 'amounts beyond 12 digits are rejected');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000c', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'The person who paid must be a member of this trip.', 'the payer must be a member');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c']::uuid[], 'equal', null) $$,
  'P0001', 'Everyone in the split must be a member of this trip.', 'non-members cannot be added to a split');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'Each person can only appear once in a split.', 'duplicate participants are rejected');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array[]::uuid[], 'equal', null) $$,
  'P0001', 'Choose at least one person to share the expense.', 'a split needs at least one person');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[], 'custom', array[50, 49]::bigint[]) $$,
  'P0001', 'The shares must add up exactly to the total.', 'custom shares must add up exactly');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[], 'custom', array[101, -1]::bigint[]) $$,
  'P0001', 'Shares cannot be negative.', 'negative shares are rejected');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'custom', array[50, 50]::bigint[]) $$,
  'P0001', 'Enter a share for each person in the split.', 'one share per participant');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'percent', null) $$,
  'P0001', 'Choose how to split the expense.', 'unknown split methods are rejected');
select throws_ok($$ select public.create_expense('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, null, null, 'equal',
    array['00000000-0000-0000-0000-00000000000a']::uuid[], null, 'souvenirs', null, '2026-11-03') $$,
  'P0001', 'Choose a valid category.', 'unknown categories are rejected');
select throws_ok($$ select public.create_expense('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, null, null, 'equal',
    array['00000000-0000-0000-0000-00000000000a']::uuid[], null, null, repeat('x', 501), '2026-11-03') $$,
  'P0001', 'The comment can be at most 500 characters.', 'long comments are rejected');

-- ── Access ───────────────────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000d');
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'This trip doesn''t exist or you don''t have access to it.', 'non-members cannot add expenses');
select throws_ok($$ select public.update_expense((select id from ids where name = 'thb'), 1, '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, null, null,
    'equal', array['00000000-0000-0000-0000-00000000000a']::uuid[], null, null, null, '2026-11-03') $$,
  'P0001', 'This expense doesn''t exist or you don''t have access to it.', 'non-members cannot edit expenses');
select throws_ok($$ select public.delete_expense((select id from ids where name = 'thb'), 1) $$,
  'P0001', 'This expense doesn''t exist or you don''t have access to it.', 'non-members cannot delete expenses');

select tests.authenticate_as_anon();
select throws_ok($$ select public.delete_expense('eeeeeeee-0000-0000-0000-00000000000a', 1) $$,
  '42501', null, 'anonymous users cannot call expense functions');

-- ── Update ───────────────────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a'); -- Alice edits Bob's expense

select lives_ok($$ select public.update_expense((select id from ids where name = 'thb'), 1,
    '00000000-0000-0000-0000-00000000000a', 100000, 'THB', 0.2, 'manual', null, 'custom',
    array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[], array[25000, 75000]::bigint[],
    'activities', 'Diving', '2026-11-05') $$,
  'any member can edit an expense');
select results_eq(
  $$ select paid_by, amount_minor, base_amount_minor, rate_source, version, category from public.expenses where id = (select id from ids where name = 'thb') $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 100000::bigint, 20000::bigint, 'manual', 2, 'activities') $$,
  'editing recalculates the converted amount and bumps the version'
);
select results_eq(
  $$ select share_minor, base_share_minor from public.expense_splits where expense_id = (select id from ids where name = 'thb') order by user_id $$,
  $$ values (25000::bigint, 5000::bigint), (75000::bigint, 15000::bigint) $$,
  'editing replaces the splits'
);
select results_eq(
  $$ select old_values->>'amount_minor', new_values->>'amount_minor', changed_by from public.expense_audit_log
     where expense_id = (select id from ids where name = 'thb') and action = 'update' $$,
  $$ values ('45000', '100000', '00000000-0000-0000-0000-00000000000a'::uuid) $$,
  'editing records old and new values and who changed them'
);

select throws_ok($$ select public.update_expense((select id from ids where name = 'thb'), 1,
    '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, null, null, 'equal', array['00000000-0000-0000-0000-00000000000a']::uuid[], null, null, null, '2026-11-05') $$,
  'P0001', 'This expense was changed by someone else. Reload to see the latest version.', 'a stale version is refused (no lost updates)');

select throws_ok($$ select public.update_expense((select id from ids where name = 'thb'), 2,
    '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, null, null, 'equal', array['00000000-0000-0000-0000-00000000000c']::uuid[], null, null, null, '2026-11-05') $$,
  'P0001', 'Everyone in the split must be a member of this trip.', 'a failed edit is refused...');
select is((select count(*)::int from public.expense_splits where expense_id = (select id from ids where name = 'thb')), 2,
  '...and leaves the old splits untouched');

-- ── Delete ───────────────────────────────────────────────────────────────
select lives_ok($$ select public.delete_expense((select id from ids where name = 'thb'), 2) $$, 'members can delete an expense');
select results_eq(
  $$ select deleted_by, version from public.expenses where id = (select id from ids where name = 'thb') and deleted_at is not null $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 3) $$,
  'deleting is a soft delete: the row stays, marked with who deleted it'
);
select is((select count(*)::int from public.expense_audit_log where expense_id = (select id from ids where name = 'thb')), 3,
  'the history keeps create, update and delete');
select throws_ok($$ select public.update_expense((select id from ids where name = 'thb'), 3,
    '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, null, null, 'equal', array['00000000-0000-0000-0000-00000000000a']::uuid[], null, null, null, '2026-11-05') $$,
  'P0001', 'This expense has been deleted.', 'deleted expenses cannot be edited');
select throws_ok($$ select public.delete_expense((select id from ids where name = 'thb'), 3) $$,
  'P0001', 'This expense has already been deleted.', 'deleting twice is refused');

-- ── Archived trips are read-only ─────────────────────────────────────────
update public.trips set status = 'archived' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select throws_ok($$ execute create_with(100, 'DKK', 1, 'same', '00000000-0000-0000-0000-00000000000a', array['00000000-0000-0000-0000-00000000000a']::uuid[], 'equal', null) $$,
  'P0001', 'Archived trips are read-only. Restore the trip to make changes.', 'no new expenses in archived trips');
select throws_ok($$ select public.delete_expense((select id from ids where name = 'dkk'), 1) $$,
  'P0001', 'Archived trips are read-only. Restore the trip to make changes.', 'no deletes in archived trips');

-- ── Direct writes stay impossible ────────────────────────────────────────
select throws_ok($$ update public.expenses set base_amount_minor = 1 where id = (select id from ids where name = 'dkk') $$,
  '42501', null, 'clients still cannot change converted amounts directly');
select throws_ok($$ select private.allocate(1, array['a'], array[1::bigint]) $$,
  '42501', null, 'internal money functions are not callable by clients');

select * from finish();
rollback;
