begin;
select plan(15);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('80000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-80@example.invalid', true),
  ('80000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-80@example.invalid', true),
  ('80000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-80@example.invalid', true);
insert into public.organizations(id, name) values ('80000000-0000-0000-0000-000000000a01', 'Org 80');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode, order_mode) values
  ('80000000-0000-0000-0000-000000000b01', '80000000-0000-0000-0000-000000000a01', 'Local 80', 'local-80', 'AB8080', 'automatica', 'directo');
insert into public.staff(id, local_id, name, phone, login_kind) values
  ('80000000-0000-0000-0000-000000000c01', '80000000-0000-0000-0000-000000000b01', 'Mesero 80', '80000001', 'pin');
insert into public.tables(id, local_id, number) values ('80000000-0000-0000-0000-000000000e01', '80000000-0000-0000-0000-000000000b01', 7);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('80000000-0000-0000-0000-000000000f01', '80000000-0000-0000-0000-000000000b01', '80000000-0000-0000-0000-000000000e01', 'open', 'qr', '80000000-0000-0000-0000-000000000c01');
-- u1 y u2 en la sesion; u3 es ajeno.
insert into public.session_devices(local_id, session_id, device_uid) values
  ('80000000-0000-0000-0000-000000000b01', '80000000-0000-0000-0000-000000000f01', '80000000-0000-0000-0000-000000000001'),
  ('80000000-0000-0000-0000-000000000b01', '80000000-0000-0000-0000-000000000f01', '80000000-0000-0000-0000-000000000002');

set local role authenticated;
set local request.jwt.claims = '{"sub":"80000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table r1 as select public.call_waiter('80000000-0000-0000-0000-000000000f01') as j;
reset role;
select is((select (j ->> 'created')::boolean from r1), true, 'CA-01: the first call is created');
select is((select count(*)::int from public.waiter_calls where device_uid = '80000000-0000-0000-0000-000000000001' and resolved_at is null), 1, 'QA-01: one open call');
select is((select count(*)::int from public.notifications where staff_id = '80000000-0000-0000-0000-000000000c01' and kind = 'llamado' and title = 'Mesa 7 te llama'), 1, 'QA-01 / RN-02: one notification to the responsible waiter');

set local role authenticated;
set local request.jwt.claims = '{"sub":"80000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table r2 as select public.call_waiter('80000000-0000-0000-0000-000000000f01') as j;
reset role;
select is((select (j ->> 'created')::boolean from r2), false, 'CA-02: the retry reports an existing call');
select is((select j ->> 'call_id' from r2), (select j ->> 'call_id' from r1), 'CA-02: the retry returns the same call');
select is((select count(*)::int from public.waiter_calls where device_uid = '80000000-0000-0000-0000-000000000001'), 1, 'QA-02 / RN-01: the retry creates no duplicate');
select is((select count(*)::int from public.notifications where kind = 'llamado'), 1, 'QA-02: the retry sends no new notification');
select is((select url from public.notifications where kind = 'llamado'), '/mesero?sesion=80000000-0000-0000-0000-000000000f01',
  'the notification opens the table session');

-- Pedir la cuenta: otro llamado, abierto junto al de atención, con su propio aviso e idempotente.
set local role authenticated;
set local request.jwt.claims = '{"sub":"80000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table r3 as select public.call_waiter('80000000-0000-0000-0000-000000000f01', 'cuenta') as j;
create temp table r4 as select public.call_waiter('80000000-0000-0000-0000-000000000f01', 'cuenta') as j;
select throws_ok($$select public.call_waiter('80000000-0000-0000-0000-000000000f01', 'propina')$$, 'P0001', 'invalid_state', 'an unknown call kind is rejected');
reset role;
select is((select (j ->> 'created')::boolean from r3), true, 'asking for the bill opens a bill call');
select is((select array_agg(kind order by kind) from public.waiter_calls where device_uid = '80000000-0000-0000-0000-000000000001' and resolved_at is null),
  array['atencion', 'cuenta'], 'the bill call lives next to the attention call');
select is((select count(*)::int from public.notifications where staff_id = '80000000-0000-0000-0000-000000000c01' and kind = 'cuenta'
  and title = 'Mesa 7 pide la cuenta' and url = '/mesero?sesion=80000000-0000-0000-0000-000000000f01'), 1,
  'asking for the bill notifies the waiter once');

set local role authenticated;
set local request.jwt.claims = '{"sub":"80000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.call_waiter('80000000-0000-0000-0000-000000000f01')$$, 'P0001', 'forbidden', 'QA-03 / CA-03: a foreign device is rejected');
set local request.jwt.claims = '{}';
select throws_ok($$select public.call_waiter('80000000-0000-0000-0000-000000000f01')$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local role anon;
select throws_ok($$select public.call_waiter('80000000-0000-0000-0000-000000000f01')$$, '42501', null, 'the anon role cannot execute call_waiter');
select * from finish();
rollback;
