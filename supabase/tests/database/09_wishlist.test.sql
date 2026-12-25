-- Wishlist: who can read, add, edit, mark done and delete ideas.
begin;
\ir ../helpers/setup.psql
select no_plan();
select tests.seed_two_trips();
-- Fixture: Alice (a) owns Trip A with member Bob (b). Carol (c) owns Trip C. Dave (d) has no trips.
-- Erin (e) is a second plain member of Trip A, with no expenses.
select tests.create_user('erin@example.com', '00000000-0000-0000-0000-00000000000e');
insert into public.trip_members (trip_id, user_id, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000e', 'member');

create temp table ids (name text primary key, id uuid);
grant all on ids to anon, authenticated;
create function pg_temp.idea(p_name text) returns uuid language sql as $$ select id from ids where name = p_name $$;

-- ── Privileges ───────────────────────────────────────────────────────────
select ok(not has_table_privilege('authenticated', 'public.ideas', 'insert,update,delete,truncate'), 'no direct writes to ideas');
select ok(not has_any_column_privilege('authenticated', 'public.ideas', 'insert,update'), 'no column-level writes to ideas');
select ok(not has_table_privilege('anon', 'public.ideas', 'select'), 'anon cannot read ideas');
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('create_idea', 'update_idea', 'set_idea_done', 'delete_idea')
       and has_function_privilege('anon', p.oid, 'execute') $$,
  'anon cannot call any wishlist function');
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and p.proname in ('assert_trip_not_archived', 'clean_idea', 'lock_idea')
       and has_function_privilege('authenticated', p.oid, 'execute') $$,
  'wishlist helpers are internal only');

-- ── Adding ───────────────────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
insert into ids select 'bob', public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', '  Wat Arun  ', '  At sunset ', ' https://example.com/wat ');
select results_eq(
  $$ select title, note, url, created_by, done_at from public.ideas where id = pg_temp.idea('bob') $$,
  $$ values ('Wat Arun', 'At sunset', 'https://example.com/wat', '00000000-0000-0000-0000-00000000000b'::uuid, null::timestamptz) $$,
  'a member can add an idea; text is trimmed and the author is the caller');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
insert into ids select 'alice', public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'Wat Arun', ' ', '');
select results_eq(
  $$ select note, url from public.ideas where id = pg_temp.idea('alice') $$,
  $$ values (null::text, null::text) $$,
  'duplicates are allowed; empty optional fields become null');

-- ── Validation ───────────────────────────────────────────────────────────
prepare add_idea(text, text, text) as select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', $1, $2, $3);
select throws_ok($$ execute add_idea(E' \n ', null, null) $$, 'P0001', 'Give the idea a title.', 'a blank title is rejected');
select throws_ok($$ execute add_idea(null, null, null) $$, 'P0001', 'Give the idea a title.', 'a missing title is rejected');
select lives_ok($$ select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', repeat('t', 120), repeat('n', 500), null) $$, 'the longest allowed values are accepted');
select throws_ok($$ select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', repeat('t', 121)) $$, 'P0001', 'Use at most 120 characters for the title.', 'a long title is rejected');
select throws_ok($$ select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'x', repeat('n', 501)) $$, 'P0001', 'Use at most 500 characters for the note.', 'a long note is rejected');
select throws_ok($$ select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'x', null, 'https://e.com/' || repeat('u', 2000)) $$, 'P0001', 'This link is too long.', 'a long link is rejected');
select throws_ok($$ execute add_idea('x', null, 'javascript:alert(1)') $$, 'P0001', 'Enter a web link that starts with http:// or https://.', 'javascript: links are rejected');
select throws_ok($$ execute add_idea('x', null, E'javascript:alert(1)\nhttps://e.com') $$, 'P0001', 'Enter a web link that starts with http:// or https://.', 'a link hidden on a second line is rejected');
select throws_ok($$ execute add_idea('x', null, 'example.com') $$, 'P0001', 'Enter a web link that starts with http:// or https://.', 'links need a scheme');

-- ── Direct writes fail even for the owner ────────────────────────────────
select throws_ok($$ insert into public.ideas (trip_id, title, created_by) values ('aaaaaaaa-0000-0000-0000-000000000001', 'x', '00000000-0000-0000-0000-00000000000b') $$, '42501', null, 'no direct insert');
select throws_ok($$ update public.ideas set title = 'x' $$, '42501', null, 'no direct update');
select throws_ok($$ delete from public.ideas $$, '42501', null, 'no direct delete');

-- ── People outside the trip ──────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000c');
select is_empty($$ select 1 from public.ideas $$, 'non-members see no ideas');
select throws_ok($$ select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'x') $$, 'P0001', 'This trip doesn''t exist or you don''t have access to it.', 'non-members cannot add');
select throws_ok($$ select public.update_idea(pg_temp.idea('bob'), 'x') $$, 'P0001', 'This idea doesn''t exist or you don''t have access to it.', 'non-members cannot edit');
select throws_ok($$ select public.set_idea_done(pg_temp.idea('bob'), true) $$, 'P0001', 'This idea doesn''t exist or you don''t have access to it.', 'non-members cannot mark done');
select throws_ok($$ select public.delete_idea(pg_temp.idea('bob')) $$, 'P0001', 'This idea doesn''t exist or you don''t have access to it.', 'non-members cannot delete');
select throws_ok($$ select public.delete_idea('99999999-0000-0000-0000-000000000001') $$, 'P0001', 'This idea doesn''t exist or you don''t have access to it.', 'a missing idea gives the same message');
select tests.authenticate_as_anon();
select throws_ok($$ select 1 from public.ideas $$, '42501', null, 'signed-out visitors cannot read');
select throws_ok($$ select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'x') $$, '42501', null, 'signed-out visitors cannot add');

-- ── Another plain member ─────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000e');
select isnt_empty($$ select 1 from public.ideas where id = pg_temp.idea('bob') $$, 'members see each other''s ideas');
select throws_ok($$ select public.update_idea(pg_temp.idea('bob'), 'x') $$, 'P0001', 'Only the person who added this idea or the trip owner can change it.', 'other members cannot edit');
select throws_ok($$ select public.delete_idea(pg_temp.idea('bob')) $$, 'P0001', 'Only the person who added this idea or the trip owner can change it.', 'other members cannot delete');
select lives_ok($$ select public.set_idea_done(pg_temp.idea('bob'), true) $$, 'any member can mark an idea done');
select isnt((select done_at from public.ideas where id = pg_temp.idea('bob')), null, 'the idea is done');

-- Marking done again keeps the first time (now() is frozen inside a test, so backdate it).
select tests.clear_authentication();
update public.ideas set done_at = '2026-11-05 12:00+00' where id = pg_temp.idea('bob');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select public.set_idea_done(pg_temp.idea('bob'), true);
select is((select done_at from public.ideas where id = pg_temp.idea('bob')), '2026-11-05 12:00+00'::timestamptz, 'marking done twice keeps the first time');
select public.set_idea_done(pg_temp.idea('bob'), false);
select is((select done_at from public.ideas where id = pg_temp.idea('bob')), null, 'done can be undone');
select throws_ok($$ select public.set_idea_done(pg_temp.idea('bob'), null) $$, 'P0001', 'Choose whether the idea is done.', 'done must be true or false');

-- ── Author and owner ─────────────────────────────────────────────────────
select lives_ok($$ select public.update_idea(pg_temp.idea('bob'), ' Wat Pho ', '', 'HTTP://example.com') $$, 'the author can edit');
select results_eq(
  $$ select title, note, url, created_by from public.ideas where id = pg_temp.idea('bob') $$,
  $$ values ('Wat Pho', null::text, 'HTTP://example.com', '00000000-0000-0000-0000-00000000000b'::uuid) $$, 'the edit is saved');
select throws_ok($$ select public.update_idea(pg_temp.idea('bob'), ' ') $$, 'P0001', 'Give the idea a title.', 'edits are validated');
select throws_ok($$ select public.update_idea(pg_temp.idea('alice'), 'x') $$, 'P0001', 'Only the person who added this idea or the trip owner can change it.', 'a member cannot edit the owner''s idea');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.update_idea(pg_temp.idea('bob'), 'Wat Pho, morning') $$, 'the trip owner can edit someone else''s idea');
select is((select created_by from public.ideas where id = pg_temp.idea('bob')), '00000000-0000-0000-0000-00000000000b'::uuid, 'an owner''s edit does not change the author');

-- ── Deleting ─────────────────────────────────────────────────────────────
select lives_ok($$ select public.delete_idea(pg_temp.idea('bob')) $$, 'the trip owner can delete someone else''s idea');
select isnt((select deleted_at from public.ideas where id = pg_temp.idea('bob')), null, 'the row stays readable, so Realtime can announce the deletion');
select throws_ok($$ select public.update_idea(pg_temp.idea('bob'), 'x') $$, 'P0001', 'This idea has been deleted.', 'a deleted idea cannot be edited');
select throws_ok($$ select public.set_idea_done(pg_temp.idea('bob'), true) $$, 'P0001', 'This idea has been deleted.', 'a deleted idea cannot be marked done');
select throws_ok($$ select public.delete_idea(pg_temp.idea('bob')) $$, 'P0001', 'This idea has been deleted.', 'a deleted idea cannot be deleted again');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
insert into ids select 'bob2', public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'Boat trip');
select lives_ok($$ select public.delete_idea(pg_temp.idea('bob2')) $$, 'the author can delete');

-- ── The author leaves ────────────────────────────────────────────────────
select tests.authenticate_as('00000000-0000-0000-0000-00000000000e');
insert into ids select 'erin', public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'Tom yum');
select lives_ok($$ select public.leave_trip('aaaaaaaa-0000-0000-0000-000000000001') $$, 'ideas do not stop someone from leaving');
select is_empty($$ select 1 from public.ideas $$, 'a former member sees no ideas, not even their own');
select throws_ok($$ select public.update_idea(pg_temp.idea('erin'), 'x') $$, 'P0001', 'This idea doesn''t exist or you don''t have access to it.', 'a former member cannot edit their idea');
select throws_ok($$ select public.delete_idea(pg_temp.idea('erin')) $$, 'P0001', 'This idea doesn''t exist or you don''t have access to it.', 'a former member cannot delete their idea');
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.update_idea(pg_temp.idea('erin'), 'Tom yum soup') $$, 'the idea stays and the owner can edit it');

-- ── Archived trips ───────────────────────────────────────────────────────
update public.trips set status = 'archived' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select isnt_empty($$ select 1 from public.ideas $$, 'ideas in an archived trip stay readable');
select throws_ok($$ select public.create_idea('aaaaaaaa-0000-0000-0000-000000000001', 'x') $$, 'P0001', 'Archived trips are read-only. Restore the trip to make changes.', 'cannot add in an archived trip');
select throws_ok($$ select public.update_idea(pg_temp.idea('alice'), 'x') $$, 'P0001', 'Archived trips are read-only. Restore the trip to make changes.', 'cannot edit in an archived trip');
select throws_ok($$ select public.set_idea_done(pg_temp.idea('alice'), true) $$, 'P0001', 'Archived trips are read-only. Restore the trip to make changes.', 'cannot mark done in an archived trip');
select throws_ok($$ select public.delete_idea(pg_temp.idea('alice')) $$, 'P0001', 'Archived trips are read-only. Restore the trip to make changes.', 'cannot delete in an archived trip');
update public.trips set status = 'active' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select lives_ok($$ select public.set_idea_done(pg_temp.idea('alice'), true) $$, 'restoring the trip makes the wishlist editable again');

select * from finish();
rollback;
