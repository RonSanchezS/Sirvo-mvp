create extension if not exists pgtap with schema extensions;

begin;
select plan(1);
select is(
  (
    select count(*)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
  ),
  0::bigint,
  'all public tables have row level security'
);
select * from finish();
rollback;
