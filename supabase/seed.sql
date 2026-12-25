-- LOCAL DEVELOPMENT DATA ONLY. Loaded by `supabase db reset`; never pushed to production.
-- Demo accounts (log in with the code from Mailpit, http://127.0.0.1:54324):
--   anna@example.com · peter@example.com · maria@example.com · jonas@example.com
-- Figures match src/test/fixtures.ts (all splits and balances are internally consistent).

-- Users (the sign-up trigger creates their profiles).
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        confirmation_token, recovery_token, email_change_token_new, email_change, created_at, updated_at)
select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email, now(),
       '{"provider":"email","providers":["email"]}', '{}', '', '', '', '', now(), now()
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'anna@example.com'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'peter@example.com'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'maria@example.com'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'jonas@example.com')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u where u.email like '%@example.com';

update public.profiles p set display_name = n.name
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'Anna Larsen'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'Peter Holm'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'Maria Costa'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'Jonas Berg')
) as n(id, name) where p.id = n.id;

-- Trips (the owner membership is added by trigger).
insert into public.trips (id, name, destination, start_date, end_date, base_currency, created_by) values
  ('b0000000-0000-4000-8000-000000000001', 'Thailand Winter', 'Bangkok & Krabi', '2026-11-20', '2026-12-12', 'DKK', 'a0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000002', 'Italy Summer Trip', 'Puglia', '2027-07-03', '2027-07-17', 'EUR', 'a0000000-0000-4000-8000-000000000003'),
  ('b0000000-0000-4000-8000-000000000003', 'Prague Weekend', 'Prague', '2026-10-09', '2026-10-11', 'DKK', 'a0000000-0000-4000-8000-000000000002');

insert into public.trip_members (trip_id, user_id, role) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'member'),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'member'),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'member'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'member'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', 'member'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'member');

-- Expenses. Phase 6 adds the validated create_expense() function; seed data is inserted
-- directly here (as the database owner) with values computed by src/lib/money.
create temp table seed_expenses (
  id uuid, trip_id uuid, paid_by uuid, amount_minor bigint, currency char(3), rate numeric, base_amount_minor bigint,
  split_method text, category text, comment text, expense_date date, shares jsonb
) on commit drop;

insert into seed_expenses values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 50000, 'DKK', 1, 50000, 'equal', 'transport', 'Taxi to Copenhagen Airport', '2026-11-20',
   '{"a0000000-0000-4000-8000-000000000001":[12500,12500],"a0000000-0000-4000-8000-000000000002":[12500,12500],"a0000000-0000-4000-8000-000000000003":[12500,12500],"a0000000-0000-4000-8000-000000000004":[12500,12500]}'),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 1500000, 'THB', 0.195, 292500, 'equal', 'accommodation', 'Riverside hotel, 3 nights', '2026-11-21',
   '{"a0000000-0000-4000-8000-000000000001":[375000,73125],"a0000000-0000-4000-8000-000000000002":[375000,73125],"a0000000-0000-4000-8000-000000000003":[375000,73125],"a0000000-0000-4000-8000-000000000004":[375000,73125]}'),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 200000, 'THB', 0.195, 39000, 'equal', 'food_drinks', 'Street food night market', '2026-11-21',
   '{"a0000000-0000-4000-8000-000000000001":[66667,13000],"a0000000-0000-4000-8000-000000000002":[66667,13000],"a0000000-0000-4000-8000-000000000003":[66666,13000]}'),
  ('c0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 30000, 'EUR', 7.46, 223800, 'equal', 'transport', 'Flights Bangkok → Krabi', '2026-11-24',
   '{"a0000000-0000-4000-8000-000000000001":[7500,55950],"a0000000-0000-4000-8000-000000000002":[7500,55950],"a0000000-0000-4000-8000-000000000003":[7500,55950],"a0000000-0000-4000-8000-000000000004":[7500,55950]}'),
  ('c0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 640000, 'THB', 0.195, 124800, 'custom', 'activities', 'Phi Phi island tour + diving for Maria', '2026-11-27',
   '{"a0000000-0000-4000-8000-000000000001":[160000,31200],"a0000000-0000-4000-8000-000000000002":[160000,31200],"a0000000-0000-4000-8000-000000000003":[320000,62400]}'),
  ('c0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 45000, 'THB', 0.195, 8775, 'equal', 'food_drinks', '7-Eleven snacks & water', '2026-12-02',
   '{"a0000000-0000-4000-8000-000000000001":[11250,2194],"a0000000-0000-4000-8000-000000000002":[11250,2194],"a0000000-0000-4000-8000-000000000003":[11250,2194],"a0000000-0000-4000-8000-000000000004":[11250,2193]}'),
  ('c0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 120000, 'THB', 0.195, 23400, 'equal', null, 'Thai massage', '2026-12-06',
   '{"a0000000-0000-4000-8000-000000000001":[60000,11700],"a0000000-0000-4000-8000-000000000003":[60000,11700]}'),
  ('c0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 600000, 'CZK', 0.295, 177000, 'equal', 'accommodation', 'Old Town apartment', '2026-10-09',
   '{"a0000000-0000-4000-8000-000000000001":[300000,88500],"a0000000-0000-4000-8000-000000000002":[300000,88500]}'),
  ('c0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 184000, 'CZK', 0.295, 54280, 'equal', 'food_drinks', 'Dinner & beer at U Fleků', '2026-10-10',
   '{"a0000000-0000-4000-8000-000000000001":[92000,27140],"a0000000-0000-4000-8000-000000000002":[92000,27140]}');

insert into public.expenses (id, trip_id, paid_by, amount_minor, currency, exchange_rate, rate_source, rate_date, base_currency,
                             base_amount_minor, split_method, category, comment, expense_date, created_by, created_at)
select e.id, e.trip_id, e.paid_by, e.amount_minor, e.currency, e.rate,
       case when e.currency = t.base_currency then 'same' else 'auto' end,
       case when e.currency = t.base_currency then null else e.expense_date end,
       t.base_currency, e.base_amount_minor, e.split_method, e.category, e.comment, e.expense_date, e.paid_by,
       e.expense_date + time '12:00'
from seed_expenses e join public.trips t on t.id = e.trip_id;

-- Leftover minor units go to the lowest user ids first (Anna 01, Peter 02, Maria 03, Jonas 04),
-- exactly as allocate() in src/lib/money does for these ids.
insert into public.expense_splits (expense_id, trip_id, user_id, share_minor, base_share_minor)
select e.id, e.trip_id, s.key::uuid, (s.value->>0)::bigint, (s.value->>1)::bigint
from seed_expenses e, jsonb_each(e.shares) s;

insert into public.expense_audit_log (expense_id, trip_id, changed_by, action, new_values, created_at)
select e.id, e.trip_id, e.paid_by, 'create',
       jsonb_build_object('amount_minor', e.amount_minor, 'currency', e.currency, 'comment', e.comment),
       e.expense_date + time '12:00'
from seed_expenses e;

-- Wishlist ideas (one done, one with a link, one by each of several people).
insert into public.ideas (trip_id, title, note, url, created_by, created_at, done_at) values
  ('b0000000-0000-4000-8000-000000000001', 'Wat Arun at sunset', 'Best seen from the other side of the river', 'https://en.wikipedia.org/wiki/Wat_Arun', 'a0000000-0000-4000-8000-000000000003', '2026-11-10 09:00+00', null),
  ('b0000000-0000-4000-8000-000000000001', 'Take a cooking class', null, null, 'a0000000-0000-4000-8000-000000000002', '2026-11-11 09:00+00', null),
  ('b0000000-0000-4000-8000-000000000001', 'Railay Beach', 'Only reachable by boat', null, 'a0000000-0000-4000-8000-000000000001', '2026-11-12 09:00+00', null),
  ('b0000000-0000-4000-8000-000000000001', 'Try tom yum', null, null, 'a0000000-0000-4000-8000-000000000004', '2026-11-13 09:00+00', null),
  ('b0000000-0000-4000-8000-000000000001', 'Phi Phi islands by boat', null, null, 'a0000000-0000-4000-8000-000000000001', '2026-11-09 09:00+00', '2026-11-27 18:00+00'),
  ('b0000000-0000-4000-8000-000000000003', 'Charles Bridge at sunrise', null, null, 'a0000000-0000-4000-8000-000000000002', '2026-10-01 09:00+00', '2026-10-10 06:00+00');

-- Archive Prague last (expenses can't be added to archived trips).
update public.trips set status = 'archived' where id = 'b0000000-0000-4000-8000-000000000003';
