-- Phase 5: invitations (link, code, email), joining, leaving and removing members.
begin;
\ir ../helpers/setup.psql
select no_plan();
select tests.seed_two_trips();
-- Fixture: Alice owns Trip A (Bob member, has an expense with Alice+Bob). Carol owns Trip C. Dave has no trips.

-- Secrets are returned once; keep them in a temp table for the test.
create temp table secrets (name text primary key, secret text, invitation_id uuid);
grant all on secrets to authenticated;

-- ── Creating invitations ──────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
insert into secrets select 'link', secret, invitation_id from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'link');
insert into secrets select 'code', secret, invitation_id from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'code');
insert into secrets select 'email', secret, invitation_id from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'email', '  DAVE@example.com ');

select ok((select secret from secrets where name = 'link') ~ '^[A-Za-z0-9_-]{43}$', 'link tokens are 43 URL-safe characters');
select ok((select secret from secrets where name = 'code') ~ '^[A-HJ-NP-Z2-9]{8}$', 'codes are 8 unambiguous characters');
select throws_ok($$ select * from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'email', 'bob@example.com') $$,
  'P0001', 'This person is already in the trip.', 'cannot invite an existing member by email');
select throws_ok($$ select * from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'email', 'not-an-email') $$,
  'P0001', 'Enter a valid email address.', 'email address is validated');
select throws_ok($$ select * from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'carrier-pigeon') $$,
  'P0001', 'Unknown invitation type.', 'invitation kind is validated');

select tests.clear_authentication();
select results_eq(
  $$ select count(*)::int from public.trip_invitations i join secrets s on s.invitation_id = i.id
     where i.token_hash = extensions.digest(s.secret, 'sha256') $$,
  $$ values (3) $$, 'only the SHA-256 hash of each secret is stored');
select results_eq($$ select invited_email::text from public.trip_invitations where kind = 'email' $$,
  $$ values ('dave@example.com') $$, 'email addresses are normalised');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select throws_ok($$ select * from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'link') $$,
  'P0001', 'Only the trip owner can invite people.', 'members cannot create invitations');
select throws_ok(format('select public.revoke_invitation(%L)', (select invitation_id from secrets where name = 'link')),
  'P0001', 'Only the trip owner can revoke invitations.', 'members cannot revoke invitations');

-- ── Joining with a link ───────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000c');
select results_eq(
  format('select status, trip_name, inviter_name, member_count from public.get_invitation_preview(%L)', (select secret from secrets where name = 'link')),
  $$ values ('ok', 'Trip A', 'alice', 2) $$, 'a valid link shows a preview');
select results_eq(
  format('select status from public.accept_invitation(%L)', (select secret from secrets where name = 'link')),
  $$ values ('ok') $$, 'Carol joins Trip A with the link');
select results_eq($$ select role from public.trip_members where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-00000000000c' $$,
  $$ values ('member') $$, 'Carol is now a regular member');
select results_eq(
  format('select status from public.accept_invitation(%L)', (select secret from secrets where name = 'link')),
  $$ values ('already_member') $$, 'joining twice is harmless (no duplicate membership)');
select results_eq($$ select count(*)::int from public.expenses where trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  $$ values (1) $$, 'after joining, Carol can see Trip A expenses');

-- ── Joining with a code (forgiving format) ───────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000d');
select results_eq(
  format('select status from public.accept_invitation(%L)',
    lower(substr((select secret from secrets where name = 'code'), 1, 4) || '-' || substr((select secret from secrets where name = 'code'), 5))),
  $$ values ('ok') $$, 'codes work in lower case with a dash');
select tests.clear_authentication();
delete from public.trip_members where user_id = '00000000-0000-0000-0000-00000000000d';

-- ── Email invitations are bound to the address ───────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select results_eq(
  format('select status from public.get_invitation_preview(%L)', (select secret from secrets where name = 'email')),
  $$ values ('invalid') $$, 'someone else cannot use an email invitation');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000d');
select results_eq($$ select trip_name, inviter_name from public.list_my_invitations() $$,
  $$ values ('Trip A', 'alice') $$, 'the invitee sees the invitation waiting for them');
select results_eq(
  format('select public.accept_email_invitation(%L)', (select invitation_id from secrets where name = 'email')),
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid) $$, 'the invitee accepts from their list');
select is_empty($$ select * from public.list_my_invitations() $$, 'accepted invitations disappear from the list');
select results_eq(
  format('select status from public.get_invitation_preview(%L)', (select secret from secrets where name = 'email')),
  $$ values ('invalid') $$, 'an email invitation works only once');
select throws_ok(format('select public.accept_email_invitation(%L)', (select invitation_id from secrets where name = 'email')),
  'P0001', 'This invitation is no longer valid. Ask the trip owner for a new one.', 'accepting a used email invitation fails');

-- ── Expired, revoked, garbage ─────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select public.revoke_invitation((select invitation_id from secrets where name = 'code'));
select tests.clear_authentication();
update public.trip_invitations set expires_at = now() - interval '1 second', created_at = now() - interval '1 day'
  where id = (select invitation_id from secrets where name = 'link');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select results_eq(format('select status from public.get_invitation_preview(%L)', (select secret from secrets where name = 'link')),
  $$ values ('invalid') $$, 'expired invitations are rejected');
select results_eq(format('select status from public.get_invitation_preview(%L)', (select secret from secrets where name = 'code')),
  $$ values ('invalid') $$, 'revoked invitations are rejected');

-- ── Rate limiting: Bob already has 3 failures; 8 more pass the limit of 10 ──
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select a.status from generate_series(1, 8) g, lateral public.accept_invitation('WRONG' || g) a;
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
insert into secrets select 'fresh', secret, invitation_id from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'link');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select results_eq(format('select status from public.get_invitation_preview(%L)', (select secret from secrets where name = 'fresh')),
  $$ values ('rate_limited') $$, 'after 10 failed attempts even a valid invitation is refused for a while');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000c');
select results_eq(format('select status from public.get_invitation_preview(%L)', (select secret from secrets where name = 'fresh')),
  $$ values ('already_member') $$, 'rate limits are per user');

-- ── Archived trips take no new members ───────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000c');
insert into secrets select 'c-link', secret, invitation_id from public.create_invitation('cccccccc-0000-0000-0000-000000000001', 'link');
update public.trips set status = 'archived' where id = 'cccccccc-0000-0000-0000-000000000001';
select throws_ok($$ select * from public.create_invitation('cccccccc-0000-0000-0000-000000000001', 'link') $$,
  'P0001', 'Archived trips can''t take new members. Restore the trip first.', 'no new invitations for archived trips');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000d');
select results_eq(format('select status from public.accept_invitation(%L)', (select secret from secrets where name = 'c-link')),
  $$ values ('archived') $$, 'cannot join an archived trip');
select is_empty($$ select 1 from public.trips where id = 'cccccccc-0000-0000-0000-000000000001' $$, 'and gains no access to it');

-- ── Leaving and removing ──────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select throws_ok($$ select public.leave_trip('aaaaaaaa-0000-0000-0000-000000000001') $$, 'P0001',
  'This person is part of expenses in this trip, so they can''t be removed. Their balance would be lost.',
  'members who are part of expenses cannot leave');
select throws_ok($$ select public.remove_trip_member('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d') $$,
  'P0001', 'Only the trip owner can remove people.', 'members cannot remove others');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select throws_ok($$ select public.leave_trip('aaaaaaaa-0000-0000-0000-000000000001') $$, 'P0001',
  'The trip owner can''t leave or be removed.', 'the owner cannot leave');
select lives_ok($$ select public.remove_trip_member('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d') $$,
  'the owner removes a member who has no expenses');
select is_empty($$ select 1 from public.trip_members where user_id = '00000000-0000-0000-0000-00000000000d' and trip_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'the removed member is gone');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000c');
select lives_ok($$ select public.leave_trip('aaaaaaaa-0000-0000-0000-000000000001') $$, 'a member without expenses can leave');
select is_empty($$ select 1 from public.trips where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$, 'after leaving, the trip is no longer visible');

-- ── Not signed in ─────────────────────────────────────────────────────────
select tests.authenticate_as_anon();
select throws_ok($$ select * from public.get_invitation_preview('x') $$, '42501', null, 'anon cannot preview invitations');
select throws_ok($$ select * from public.accept_invitation('x') $$, '42501', null, 'anon cannot accept invitations');
select throws_ok($$ select * from public.create_invitation('aaaaaaaa-0000-0000-0000-000000000001', 'link') $$, '42501', null, 'anon cannot create invitations');

select * from finish();
rollback;
