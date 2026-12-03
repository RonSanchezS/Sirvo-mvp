begin;
select plan(34);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('31000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'dueno@pruebas.invalid', false),
  ('31000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'encargado@pruebas.invalid', false),
  ('31000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'cajero@pruebas.invalid', false),
  ('31000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'mesero@pruebas.invalid', false),
  ('31000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'cocina@pruebas.invalid', false),
  ('31000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'otro-local@pruebas.invalid', false),
  ('31000000-0000-0000-0000-000000000007', 'authenticated', 'authenticated', null, true),
  ('31000000-0000-0000-0000-000000000008', 'authenticated', 'authenticated', null, true);

insert into public.organizations (id, name)
values ('32000000-0000-0000-0000-000000000001', 'Organización Realtime');

insert into public.locals (id, org_id, name, slug, staff_code, active) values
  ('33000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001', 'Local Realtime A', 'realtime-a', 'RA0001', true),
  ('33000000-0000-0000-0000-000000000002', '32000000-0000-0000-0000-000000000001', 'Local Realtime B', 'realtime-b', 'RB0002', true);

insert into public.staff (id, local_id, name, phone, auth_user_id, login_kind) values
  ('34000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', 'Dueño A', '71000001', '31000000-0000-0000-0000-000000000001', 'email'),
  ('34000000-0000-0000-0000-000000000002', '33000000-0000-0000-0000-000000000001', 'Encargado A', '71000002', '31000000-0000-0000-0000-000000000002', 'email'),
  ('34000000-0000-0000-0000-000000000003', '33000000-0000-0000-0000-000000000001', 'Cajero A', '71000003', '31000000-0000-0000-0000-000000000003', 'email'),
  ('34000000-0000-0000-0000-000000000004', '33000000-0000-0000-0000-000000000001', 'Mesero A', '71000004', '31000000-0000-0000-0000-000000000004', 'email'),
  ('34000000-0000-0000-0000-000000000005', '33000000-0000-0000-0000-000000000001', 'Cocina A', '71000005', '31000000-0000-0000-0000-000000000005', 'email'),
  ('34000000-0000-0000-0000-000000000006', '33000000-0000-0000-0000-000000000002', 'Mesero B', '72000006', '31000000-0000-0000-0000-000000000006', 'email');

insert into public.staff_roles (local_id, staff_id, role) values
  ('33000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000001', 'dueno'),
  ('33000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000002', 'encargado'),
  ('33000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000003', 'cajero'),
  ('33000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000004', 'mesero'),
  ('33000000-0000-0000-0000-000000000001', '34000000-0000-0000-0000-000000000005', 'cocina'),
  ('33000000-0000-0000-0000-000000000002', '34000000-0000-0000-0000-000000000006', 'mesero');

insert into public.tables (id, local_id, number) values
  ('35000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', 1),
  ('35000000-0000-0000-0000-000000000002', '33000000-0000-0000-0000-000000000001', 2),
  ('35000000-0000-0000-0000-000000000003', '33000000-0000-0000-0000-000000000002', 1);

insert into public.table_sessions (id, local_id, table_id, status, opened_via) values
  ('36000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000001', 'open', 'qr'),
  ('36000000-0000-0000-0000-000000000002', '33000000-0000-0000-0000-000000000001', '35000000-0000-0000-0000-000000000002', 'open', 'qr'),
  ('36000000-0000-0000-0000-000000000003', '33000000-0000-0000-0000-000000000002', '35000000-0000-0000-0000-000000000003', 'open', 'qr');

insert into public.session_devices (local_id, session_id, device_uid) values
  ('33000000-0000-0000-0000-000000000001', '36000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000007'),
  ('33000000-0000-0000-0000-000000000001', '36000000-0000-0000-0000-000000000002', '31000000-0000-0000-0000-000000000008');

set local role authenticated;

-- Four checks per staff actor: own KDS, crossed KDS, own staff topic and local session.
set local request.jwt.claims = '{"sub":"31000000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(private.can_listen('local:33000000-0000-0000-0000-000000000001:kds'), 'owner can listen to own KDS');
select ok(not private.can_listen('local:33000000-0000-0000-0000-000000000002:kds'), 'owner cannot listen to another local KDS');
select ok(private.can_listen('staff:34000000-0000-0000-0000-000000000001'), 'owner can listen to own staff topic');
select ok(private.can_listen('session:36000000-0000-0000-0000-000000000001'), 'owner can listen to a session in own local');

set local request.jwt.claims = '{"sub":"31000000-0000-0000-0000-000000000002","role":"authenticated"}';
select ok(private.can_listen('local:33000000-0000-0000-0000-000000000001:kds'), 'manager can listen to own KDS');
select ok(not private.can_listen('local:33000000-0000-0000-0000-000000000002:kds'), 'manager cannot listen to another local KDS');
select ok(private.can_listen('staff:34000000-0000-0000-0000-000000000002'), 'manager can listen to own staff topic');
select ok(private.can_listen('session:36000000-0000-0000-0000-000000000001'), 'manager can listen to a session in own local');

set local request.jwt.claims = '{"sub":"31000000-0000-0000-0000-000000000003","role":"authenticated"}';
select ok(not private.can_listen('local:33000000-0000-0000-0000-000000000001:kds'), 'cashier cannot listen to KDS');
select ok(not private.can_listen('local:33000000-0000-0000-0000-000000000002:kds'), 'cashier cannot listen to another local KDS');
select ok(private.can_listen('staff:34000000-0000-0000-0000-000000000003'), 'cashier can listen to own staff topic');
select ok(private.can_listen('session:36000000-0000-0000-0000-000000000001'), 'cashier can listen to a session in own local');

set local request.jwt.claims = '{"sub":"31000000-0000-0000-0000-000000000004","role":"authenticated"}';
select ok(private.can_listen('local:33000000-0000-0000-0000-000000000001:kds'), 'waiter can listen to own KDS');
select ok(not private.can_listen('local:33000000-0000-0000-0000-000000000002:kds'), 'waiter cannot listen to another local KDS');
select ok(private.can_listen('staff:34000000-0000-0000-0000-000000000004'), 'waiter can listen to own staff topic');
select ok(private.can_listen('session:36000000-0000-0000-0000-000000000001'), 'waiter can listen to a session in own local');

set local request.jwt.claims = '{"sub":"31000000-0000-0000-0000-000000000005","role":"authenticated"}';
select ok(private.can_listen('local:33000000-0000-0000-0000-000000000001:kds'), 'kitchen can listen to own KDS');
select ok(not private.can_listen('local:33000000-0000-0000-0000-000000000002:kds'), 'kitchen cannot listen to another local KDS');
select ok(private.can_listen('staff:34000000-0000-0000-0000-000000000005'), 'kitchen can listen to own staff topic');
select ok(private.can_listen('session:36000000-0000-0000-0000-000000000001'), 'kitchen can listen to a session in own local');

-- Four device checks: own session, sibling session, crossed local and a staff topic.
set local request.jwt.claims = '{"sub":"31000000-0000-0000-0000-000000000007","role":"authenticated","is_anonymous":true}';
select ok(private.can_listen('session:36000000-0000-0000-0000-000000000001'), 'device can listen to own session');
select ok(not private.can_listen('session:36000000-0000-0000-0000-000000000002'), 'device cannot listen to another session in same local');
select ok(not private.can_listen('session:36000000-0000-0000-0000-000000000003'), 'device cannot listen to a session in another local');
select ok(not private.can_listen('staff:34000000-0000-0000-0000-000000000004'), 'device cannot listen to a staff topic');

select ok(not private.can_listen('staff:34000000-0000-0000-0000-000000000001'), 'staff cannot listen to another recipient topic');
select lives_ok($$select private.can_listen('local:not-a-uuid:kds')$$, 'malformed UUID is denied without a cast error');
select ok(not private.can_listen('local:not-a-uuid:kds'), 'malformed UUID returns false');
select ok(not private.can_listen('unknown:33000000-0000-0000-0000-000000000001'), 'unknown topic returns false');
select ok(not private.can_listen(repeat('x', 51)), 'oversized topic returns false');

reset role;
select is(
  (select cmd from pg_policies where schemaname = 'realtime' and tablename = 'messages'
    and policyname = 'realtime_broadcast_subscribe'),
  'SELECT',
  'Realtime policy only grants reads'
);
select ok(
  (select qual like '%extension%broadcast%' and qual like '%can_listen%'
   from pg_policies where schemaname = 'realtime' and tablename = 'messages'
     and policyname = 'realtime_broadcast_subscribe'),
  'Realtime read policy is limited to authorized broadcast topics'
);
select is(
  (select count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages'
    and cmd = 'INSERT' and 'authenticated' = any (roles)),
  0::bigint,
  'authenticated clients have no Realtime INSERT policy'
);
select ok(not has_function_privilege('anon', 'private.can_listen(text)', 'EXECUTE'),
  'anonymous database role cannot call the authorization helper');
select ok(has_function_privilege('authenticated', 'private.can_listen(text)', 'EXECUTE'),
  'authenticated database role can evaluate the authorization helper');

select * from finish();
rollback;
