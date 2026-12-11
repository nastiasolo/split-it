-- Structural guarantees: RLS everywhere, reference data present, nothing exposed by accident.
begin;
\ir ../helpers/setup.psql
select no_plan();

-- Every table in the API schema must have Row Level Security enabled.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every public table has RLS enabled'
);

select results_eq(
  $$ select code::text, minor_units::int from public.currencies where code in ('DKK', 'JPY', 'KWD', 'THB') order by code $$,
  $$ values ('DKK', 2), ('JPY', 0), ('KWD', 3), ('THB', 2) $$,
  'currencies are seeded with ISO 4217 decimal places'
);

-- No floating-point money columns anywhere.
select is_empty(
  $$ select table_name || '.' || column_name from information_schema.columns
     where table_schema = 'public' and data_type in ('real', 'double precision') $$,
  'no float columns in the public schema'
);

-- Trigger/helper functions are not callable by API roles.
select ok(not has_function_privilege('authenticated', 'public.add_trip_owner()', 'execute'), 'add_trip_owner not executable by clients');
select ok(not has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'), 'handle_new_user not executable by clients');
select ok(not has_function_privilege('anon', 'private.is_trip_member(uuid)', 'execute'), 'anon cannot call private helpers');
select ok(not has_schema_privilege('anon', 'private', 'usage'), 'anon has no access to the private schema');

-- Clients have no write privileges on money tables at all.
select ok(not has_table_privilege('authenticated', 'public.expenses', 'insert,update,delete'), 'no direct writes to expenses');
select ok(not has_table_privilege('authenticated', 'public.expense_splits', 'insert,update,delete'), 'no direct writes to expense_splits');
select ok(not has_table_privilege('authenticated', 'public.expense_audit_log', 'insert,update,delete,truncate'), 'audit log is read-only');
select ok(not has_table_privilege('anon', 'public.trips', 'select'), 'anon cannot read trips');

select * from finish();
rollback;
