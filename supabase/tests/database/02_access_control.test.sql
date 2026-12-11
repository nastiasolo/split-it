-- Requirements 13 & 14: unauthorized access attempts fail, and users from different trips
-- cannot see each other's data. Alice owns Trip A (Bob is a member), Carol owns Trip C.
begin;
\ir ../helpers/setup.psql
select no_plan();
select tests.seed_two_trips();

-- ── Carol (outsider to Trip A) ─────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000c');

select results_eq($$ select name from public.trips $$, $$ values ('Trip C') $$, 'Carol sees only her own trip');
select is_empty($$ select 1 from public.expenses where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'Carol cannot see Trip A expenses');
select is_empty($$ select 1 from public.expense_splits where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'Carol cannot see Trip A splits');
select is_empty($$ select 1 from public.expense_audit_log where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'Carol cannot see Trip A history');
select is_empty($$ select 1 from public.trip_members where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'Carol cannot see Trip A members');
select is_empty($$ select 1 from public.trip_invitations where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'Carol cannot see Trip A invitations');
select results_eq($$ select display_name from public.profiles $$, $$ values ('carol') $$, 'Carol sees only her own profile');
select results_eq(
  $$ with u as (update public.trips set name = 'hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'Carol cannot rename Trip A');

-- ── Bob (member of Trip A, not owner) ─────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');

select results_eq($$ select name from public.trips $$, $$ values ('Trip A') $$, 'Bob sees Trip A only');
select results_eq($$ select count(*)::int from public.expenses $$, $$ values (1) $$, 'Bob sees Trip A expense');
select results_eq($$ select count(*)::int from public.expense_splits $$, $$ values (2) $$, 'Bob sees both Trip A splits');
select results_eq($$ select display_name from public.profiles order by display_name $$, $$ values ('alice'), ('bob') $$,
  'Bob sees co-member Alice but not Carol');
select throws_ok($$ select email from public.profiles $$, '42501', null, 'Bob cannot read email addresses');
select is_empty($$ select 1 from public.trip_invitations $$, 'non-owners cannot see invitations');

-- Direct writes to money data are impossible, even for members.
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 100, 'DKK', 1, 'same', 'DKK', 100, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'members cannot insert expenses directly');
select throws_ok($$ update public.expenses set base_amount_minor = 1 $$, '42501', null, 'members cannot change converted amounts');
select throws_ok($$ delete from public.expenses $$, '42501', null, 'members cannot delete expenses directly');
select throws_ok($$ update public.expense_splits set base_share_minor = 0 $$, '42501', null, 'members cannot change shares (balances)');
select throws_ok($$ insert into public.expense_splits values ('eeeeeeee-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 0, 0) $$,
  '42501', null, 'members cannot add people to splits');
select throws_ok($$ insert into public.expense_audit_log (expense_id, trip_id, action, new_values) values (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'create', '{}') $$,
  '42501', null, 'audit log: no inserts');
select throws_ok($$ update public.expense_audit_log set action = 'update' $$, '42501', null, 'audit log: no updates');
select throws_ok($$ delete from public.expense_audit_log $$, '42501', null, 'audit log: no deletes');

-- Membership and invitations cannot be manipulated directly.
select throws_ok($$ insert into public.trip_members (trip_id, user_id) values ('cccccccc-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'Bob cannot add himself to Trip C');
select throws_ok($$ update public.trip_members set role = 'owner' $$, '42501', null, 'Bob cannot make himself owner');
select throws_ok($$ select token_hash from public.trip_invitations $$, '42501', null, 'invitation hashes are never readable');

-- Trip settings are owner-only.
select results_eq(
  $$ with u as (update public.trips set name = 'Bob was here' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'members cannot change trip settings');
select results_eq(
  $$ with u as (update public.trips set status = 'archived' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'members cannot archive the trip');

-- Profiles: own display name only; email is not writable.
select results_eq(
  $$ with u as (update public.profiles set display_name = 'Bobby' where id = '00000000-0000-0000-0000-00000000000b' returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'Bob can change his own display name');
select results_eq(
  $$ with u as (update public.profiles set display_name = 'hacked' where id = '00000000-0000-0000-0000-00000000000a' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'Bob cannot change Alice''s display name');
select throws_ok($$ update public.profiles set email = 'x@example.com' $$, '42501', null, 'email cannot be changed via profiles');
select throws_ok($$ update public.profiles set display_name = '   ' where id = '00000000-0000-0000-0000-00000000000b' $$,
  '23514', null, 'blank display names are rejected');

-- Creating trips: allowed, but never as someone else and never pre-archived.
select throws_ok($$ insert into public.trips (name, start_date, end_date, base_currency, created_by) values ('Spoof', '2027-01-01', '2027-01-02', 'EUR', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'cannot create a trip on someone else''s behalf');
select throws_ok($$ insert into public.trips (name, start_date, end_date, base_currency, status) values ('X', '2027-01-01', '2027-01-02', 'EUR', 'archived') $$,
  '42501', null, 'cannot set status on insert');
select lives_ok($$ insert into public.trips (name, start_date, end_date, base_currency) values ('Bob''s trip', '2027-01-01', '2027-01-05', 'EUR') $$,
  'any signed-in user can create a trip');
select results_eq(
  $$ select m.role from public.trip_members m join public.trips t on t.id = m.trip_id
     where t.name = 'Bob''s trip' and m.user_id = '00000000-0000-0000-0000-00000000000b' $$,
  $$ values ('owner') $$, 'the creator automatically becomes the owner');

-- ── Alice (owner of Trip A) ───────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select results_eq(
  $$ with u as (update public.trips set name = 'Trip A (renamed)' where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'the owner can change trip settings');
select results_eq($$ select count(*)::int from public.trip_invitations $$, $$ values (1) $$, 'the owner sees invitations');

-- ── Dave (no trips) and anonymous visitors ─────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000d');
select is_empty($$ select 1 from public.trips $$, 'a user with no trips sees no trips');
select is_empty($$ select 1 from public.expenses $$, 'a user with no trips sees no expenses');
select ok((select count(*) from public.currencies) > 100, 'signed-in users can read currencies');

select tests.authenticate_as_anon();
select throws_ok($$ select * from public.trips $$, '42501', null, 'anon cannot read trips');
select throws_ok($$ select * from public.expenses $$, '42501', null, 'anon cannot read expenses');
select throws_ok($$ select id from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ insert into public.trips (name, start_date, end_date, base_currency) values ('x', '2027-01-01', '2027-01-02', 'EUR') $$,
  '42501', null, 'anon cannot create trips');

select * from finish();
rollback;
