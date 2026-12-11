-- Requirement 12 (archived trip restrictions) and data integrity rules that hold for
-- EVERY caller, including server-side functions and the database superuser.
begin;
\ir ../helpers/setup.psql
select no_plan();
select tests.seed_two_trips();

-- ── Sign-up ───────────────────────────────────────────────────────────────
select results_eq(
  $$ select display_name, email::text from public.profiles where id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('alice', 'alice@example.com') $$, 'sign-up creates a profile named after the email');
update auth.users set email = 'alice.new@example.com' where id = '00000000-0000-0000-0000-00000000000a';
select results_eq($$ select email::text from public.profiles where id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('alice.new@example.com') $$, 'email changes are copied to the profile');

-- ── Membership ────────────────────────────────────────────────────────────
select throws_ok($$ insert into public.trip_members (trip_id, user_id) values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b') $$,
  '23505', null, 'no duplicate memberships');
select throws_ok($$ update public.trip_members set role = 'owner' where user_id = '00000000-0000-0000-0000-00000000000b' $$,
  '23505', null, 'a trip has exactly one owner');
select throws_ok($$ update public.trips set created_by = '00000000-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', 'The trip creator cannot be changed.', 'the creator is immutable');

-- ── Expense integrity ─────────────────────────────────────────────────────
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 100, 'DKK', 1, 'same', 'DKK', 100, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000c') $$,
  '23503', null, 'the payer must be a trip member');
select throws_ok($$ insert into public.expense_splits values ('eeeeeeee-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 0, 0) $$,
  '23503', null, 'non-members cannot be added to a split');
select throws_ok($$ insert into public.expense_splits values ('eeeeeeee-0000-0000-0000-00000000000a', 'cccccccc-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 0, 0) $$,
  '23503', null, 'a split cannot point at an expense from another trip');
select throws_ok($$ insert into public.expense_splits values ('eeeeeeee-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 1, 1) $$,
  '23505', null, 'a person appears at most once per split');
select throws_ok($$ update public.expense_splits set base_share_minor = -1 where user_id = '00000000-0000-0000-0000-00000000000b' $$,
  '23514', null, 'shares cannot be negative');


select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 0, 'DKK', 1, 'same', 'DKK', 0, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000a') $$,
  '23514', null, 'zero amounts are rejected');
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'XYZ', 1, 'auto', 'DKK', 100, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000a') $$,
  '23503', null, 'unknown currencies are rejected');
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'EUR', 0, 'auto', 'DKK', 100, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000a') $$,
  '23514', null, 'a zero exchange rate is rejected');
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1.1, 'same', 'DKK', 110, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000a') $$,
  '23514', null, 'same-currency expenses must use rate 1');
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'EUR', 1, 'same', 'DKK', 100, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000a') $$,
  '23514', null, '"same" rate source requires the base currency');
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by, category)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, 'same', 'DKK', 100, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000a', 'hacking') $$,
  '23514', null, 'unknown categories are rejected');
select throws_ok($$ insert into public.trips (name, start_date, end_date, base_currency, created_by) values ('Backwards', '2027-01-10', '2027-01-01', 'EUR', '00000000-0000-0000-0000-00000000000a') $$,
  '23514', null, 'a trip cannot end before it starts');
select throws_ok($$ insert into public.trip_invitations (trip_id, kind, token_hash, created_by, expires_at) values ('aaaaaaaa-0000-0000-0000-000000000001', 'email', extensions.digest('x', 'sha256'), '00000000-0000-0000-0000-00000000000a', now() + interval '1 day') $$,
  '23514', null, 'email invitations need an email address');
select throws_ok($$ insert into public.trip_invitations (trip_id, kind, token_hash, created_by, expires_at) values ('aaaaaaaa-0000-0000-0000-000000000001', 'link', '\x00', '00000000-0000-0000-0000-00000000000a', now() + interval '1 day') $$,
  '23514', null, 'invitation hashes must be SHA-256 sized');
select throws_ok($$ insert into public.expense_audit_log (expense_id, trip_id, action, old_values, new_values) values (gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'create', '{}', '{}') $$,
  '23514', null, 'audit entries must match their action');

-- ── Base currency rule (decision §10.1) ───────────────────────────────────
select throws_ok($$ update public.trips set base_currency = 'EUR' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', 'The base currency cannot be changed after expenses have been added.', 'base currency is locked once expenses exist');
insert into public.trips (id, name, start_date, end_date, base_currency, created_by)
  values ('bbbbbbbb-0000-0000-0000-000000000001', 'Empty', '2027-01-01', '2027-01-02', 'DKK', '00000000-0000-0000-0000-00000000000a');
select lives_ok($$ update public.trips set base_currency = 'EUR' where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$,
  'base currency can change while the trip has no expenses');

-- ── Archived trips are read-only (requirement 12) ─────────────────────────
select lives_ok($$ update public.trips set status = 'archived' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'a trip can be archived');
select throws_ok($$ insert into public.expenses (trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, base_currency, base_amount_minor, split_method, expense_date, created_by)
                    values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 100, 'DKK', 1, 'same', 'DKK', 100, 'equal', '2026-11-03', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'archived: cannot add expenses');
select throws_ok($$ update public.expenses set comment = 'edited' where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'archived: cannot edit expenses');
select throws_ok($$ update public.expenses set deleted_at = now(), deleted_by = '00000000-0000-0000-0000-00000000000a' where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'archived: cannot delete expenses');
select throws_ok($$ delete from public.expense_splits where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'archived: cannot change splits');
select throws_ok($$ update public.trips set name = 'Renamed' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'archived: cannot change trip details');
select lives_ok($$ update public.trips set status = 'active' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'an archived trip can be restored');
select lives_ok($$ update public.expenses set comment = 'edited' where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'after restoring, expenses can be changed again');
-- Trip C was never archived and is unaffected.
select lives_ok($$ update public.expenses set comment = 'fine' where trip_id = 'cccccccc-0000-0000-0000-000000000001' $$,
  'other trips are unaffected by archiving');

select * from finish();
rollback;
