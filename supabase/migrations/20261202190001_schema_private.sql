create schema if not exists private;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

revoke insert, update, delete on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- Private functions receive individually scoped EXECUTE grants after creation.
alter default privileges in schema private revoke all on functions from anon, authenticated;
