-- Phase 8: only tables without private data are streamed by Realtime.
begin;
\ir ../helpers/setup.psql
select plan(2);

select is(
  (select string_agg(tablename::text, ',' order by tablename::text) from pg_publication_tables
   where pubname = 'supabase_realtime' and schemaname = 'public'),
  'expenses,ideas,trip_members,trips',
  'Realtime publishes exactly trips, trip_members, expenses and ideas'
);
select ok(
  not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename in ('profiles', 'trip_invitations')),
  'profiles (emails) and invitations (token hashes) are never published'
);

select * from finish();
rollback;
