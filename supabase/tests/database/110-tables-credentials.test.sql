begin;
select plan(23);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('20000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'dueno20@example.invalid', false),
  ('20000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'mes20@example.invalid', false),
  ('20000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'enc20@example.invalid', false);
insert into public.organizations(id, name) values ('20000000-0000-0000-0000-0000000000a1', 'Org 20');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('20000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000a1', 'Local 20', 'local-20', 'AB2020'),
  ('20000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000a1', 'Local 20b', 'local-20b', 'AB2021');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '20000000-0000-0000-0000-0000000000a1', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind, pin_must_change, failed_pin_attempts, locked) values
  ('20000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000b1', 'Dueno', '70000201', '20000000-0000-0000-0000-000000000001', 'email', false, 0, false),
  ('20000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-0000000000b1', 'Mes', '70000202', '20000000-0000-0000-0000-000000000002', 'pin', false, 0, false),
  ('20000000-0000-0000-0000-0000000000c3', '20000000-0000-0000-0000-0000000000b2', 'Enc otro', '70000203', '20000000-0000-0000-0000-000000000003', 'pin', false, 0, false);
insert into public.staff_roles(local_id, staff_id, role) values
  ('20000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000c1', 'dueno'),
  ('20000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000c2', 'mesero'),
  ('20000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000c3', 'encargado');
insert into public.zones(id, local_id, name) values
  ('20000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000b1', 'Salon'),
  ('20000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000b2', 'Otra');
-- La mesa 100 queda libre; la 101 tiene una sesión abierta.
insert into public.tables(id, local_id, number) values
  ('20000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000b1', 100),
  ('20000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000b1', 101);
insert into public.table_sessions(local_id, table_id, status, opened_via) values
  ('20000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000e2', 'open', 'qr');
create temp table tok_before as select id, qr_token, nfc_token from public.tables where number in (100, 101);

-- Dueño
set local role authenticated;
set local request.jwt.claims = '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(jsonb_array_length((select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000d1', 1, 10)) -> 'created'), 10,
  'bulk create 1-10 creates ten tables');
select ok((select jsonb_array_length(r -> 'created') = 0 and jsonb_array_length(r -> 'skipped') = 10
  from (select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000d1', 1, 10) r) x),
  'repeating the range creates nothing and reports the duplicates');
select ok((select r -> 'created' = '[11,12]'::jsonb and r -> 'skipped' = '[8,9,10]'::jsonb
  from (select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', null, 8, 12) r) x),
  'overlapping range creates only the new numbers');
select throws_ok($$select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', null, 5, 1)$$, 'P0001', 'invalid_state', 'inverted range is rejected');
select throws_ok($$select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', null, 1, 1000)$$, 'P0001', 'invalid_state', 'oversized range is rejected');
select throws_ok($$select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000d2', 20, 21)$$,
  'P0001', 'not_found', 'zone of another local is rejected');
select lives_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000e1', 'qr')$$, 'rotate QR of a free table');

reset role;
select ok((select t.qr_token <> b.qr_token and t.nfc_token = b.nfc_token and t.qr_token ~ '^[A-Za-z0-9_-]{22}$'
  from public.tables t join tok_before b using (id) where t.id = '20000000-0000-0000-0000-0000000000e1'),
  'only the QR token changed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000e1', 'nfc')$$, 'rotate NFC of a free table');

reset role;
select ok((select t.nfc_token <> b.nfc_token and t.nfc_token ~ '^[A-Za-z0-9_-]{22}$'
  from public.tables t join tok_before b using (id) where t.id = '20000000-0000-0000-0000-0000000000e1'),
  'the NFC token changed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000e2', 'qr')$$, 'P0001', 'invalid_state', 'QR rotation blocked by an open session');
select throws_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000e2', 'nfc')$$, 'P0001', 'invalid_state', 'NFC rotation blocked by an open session');
select throws_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000e1', 'otro')$$, 'P0001', 'invalid_state', 'unknown kind is rejected');
select throws_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000ff', 'qr')$$, 'P0001', 'not_found', 'unknown table');

reset role;
select ok((select count(*) = 1 from public.tables t join tok_before b using (id)
  where t.id = '20000000-0000-0000-0000-0000000000e2' and t.qr_token = b.qr_token and t.nfc_token = b.nfc_token),
  'the open-session table kept both tokens');

-- Mesero
set local role authenticated;
set local request.jwt.claims = '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', null, 30, 31)$$, 'P0001', 'forbidden', 'waiter cannot bulk create');
select throws_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000e1', 'qr')$$, 'P0001', 'forbidden', 'waiter cannot rotate');
select throws_ok($$insert into public.zones(local_id, name) values ('20000000-0000-0000-0000-0000000000b1', 'X')$$, '42501', null, 'waiter cannot create zones');
select throws_ok($$insert into public.tables(local_id, number) values ('20000000-0000-0000-0000-0000000000b1', 200)$$, '42501', null, 'waiter cannot create tables');

-- Encargado de otro local
set local request.jwt.claims = '{"sub":"20000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.tables_bulk_create('20000000-0000-0000-0000-0000000000b1', null, 30, 31)$$, 'P0001', 'forbidden', 'other local manager cannot bulk create');
select throws_ok($$select public.table_rotate_token('20000000-0000-0000-0000-0000000000e1', 'qr')$$, 'P0001', 'forbidden', 'other local manager cannot rotate');

reset role;
select ok(exists (select 1 from public.audit_log where action = 'create_tables' and actor_staff_id = '20000000-0000-0000-0000-0000000000c1')
  and exists (select 1 from public.audit_log where action = 'rotate_table_token' and entity_id = '20000000-0000-0000-0000-0000000000e1'
    and (after ->> 'kind') = 'qr' and actor_staff_id = '20000000-0000-0000-0000-0000000000c1'),
  'creation and rotation are audited with the actor');
select is((select count(*) from public.tables where local_id = '20000000-0000-0000-0000-0000000000b1' and number <= 12), 12::bigint,
  'each number exists exactly once');

select * from finish();
rollback;
