-- Phase 7: who can see balances. (The numbers themselves are covered by 05_money_parity.)
begin;
\ir ../helpers/setup.psql
select no_plan();
select tests.seed_two_trips();
-- Fixture: Alice (a) owns Trip A with Bob (b) and one DKK 100.00 expense split 50/50. Carol (c) owns Trip C.

select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select results_eq(
  $$ select user_id, paid_minor, owed_minor, net_minor from public.get_trip_balances('aaaaaaaa-0000-0000-0000-000000000001') $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 10000::bigint, 5000::bigint, 5000::bigint),
            ('00000000-0000-0000-0000-00000000000b'::uuid, 0::bigint, 5000::bigint, -5000::bigint) $$,
  'members see every member''s balance in their trip'
);
select is_empty(
  $$ select * from public.get_trip_balances('cccccccc-0000-0000-0000-000000000001') $$,
  'balances of a trip you are not in return nothing (RLS applies inside the function)'
);
select results_eq(
  $$ select trip_id, expense_count, total_minor, my_net_minor from public.get_my_trip_summaries() $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid, 1, 10000::bigint, -5000::bigint) $$,
  'trip summaries cover only your own trips'
);

select tests.authenticate_as('00000000-0000-0000-0000-00000000000d');
select is_empty($$ select * from public.get_my_trip_summaries() $$, 'someone with no trips gets no summaries');

select tests.authenticate_as_anon();
select throws_ok($$ select * from public.get_trip_balances('aaaaaaaa-0000-0000-0000-000000000001') $$,
  '42501', null, 'anonymous users cannot call get_trip_balances');
select throws_ok($$ select * from public.get_my_trip_summaries() $$,
  '42501', null, 'anonymous users cannot call get_my_trip_summaries');

select * from finish();
rollback;
