begin;
select plan(9);
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('14000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'owner14@example.invalid', false),
  ('14000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'other14@example.invalid', false);
insert into public.organizations(id, name) values ('14000000-0000-0000-0000-0000000000a1', 'Org 14');
insert into public.locals(id, org_id, name, slug, staff_code)
  values ('14000000-0000-0000-0000-0000000000b1', '14000000-0000-0000-0000-0000000000a1', 'Local 14', 'local-14', 'AB1414');
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind)
  values ('14000000-0000-0000-0000-0000000000c1', '14000000-0000-0000-0000-0000000000b1', 'Dueño', '70000000',
    '14000000-0000-0000-0000-000000000001', 'email');
insert into public.staff_roles(local_id, staff_id, role)
  values ('14000000-0000-0000-0000-0000000000b1', '14000000-0000-0000-0000-0000000000c1', 'dueno');

select ok(has_function_privilege('authenticated', 'public.accept_terms(text)', 'execute'), 'authenticated can execute');
select ok(not has_function_privilege('anon', 'public.accept_terms(text)', 'execute'), 'anon cannot execute');
select ok(not has_table_privilege('authenticated', 'public.terms_acceptances', 'insert'), 'no direct insert');

set local role authenticated;
set local request.jwt.claims = '{"sub":"14000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.accept_terms('2026-12-01')$$, 'P0001', 'forbidden', 'non-owner cannot accept');

set local request.jwt.claims = '{"sub":"14000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.accept_terms('')$$, 'P0001', 'invalid_state', 'empty version rejected');
select lives_ok($$select public.accept_terms('2026-12-01')$$, 'owner accepts');
select lives_ok($$select public.accept_terms('2026-12-01')$$, 'second call is idempotent');
select is((select count(*) from public.terms_acceptances where version = '2026-12-01'), 1::bigint, 'one row per user+version');
set local request.jwt.claims = '{"sub":"14000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*) from public.terms_acceptances), 0::bigint, 'RLS hides other users acceptances');
select * from finish();
rollback;
