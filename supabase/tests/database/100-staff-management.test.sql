begin;
select plan(24);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('19000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'dueno19@example.invalid', false),
  ('19000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'enc19@example.invalid', false),
  ('19000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'mes19@example.invalid', false),
  ('19000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'bloq19@example.invalid', false),
  ('19000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'enc19b@example.invalid', false),
  ('19000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'enc19c@example.invalid', false),
  ('19000000-0000-0000-0000-000000000007', 'authenticated', 'authenticated', 'nuevo19@example.invalid', false);
insert into public.organizations(id, name) values ('19000000-0000-0000-0000-0000000000a1', 'Org 19');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('19000000-0000-0000-0000-0000000000b1', '19000000-0000-0000-0000-0000000000a1', 'Local 19', 'local-19', 'AB1919'),
  ('19000000-0000-0000-0000-0000000000b2', '19000000-0000-0000-0000-0000000000a1', 'Local 19b', 'local-19b', 'AB1920');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '19000000-0000-0000-0000-0000000000a1', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind, pin_must_change, failed_pin_attempts, locked) values
  ('19000000-0000-0000-0000-0000000000c1', '19000000-0000-0000-0000-0000000000b1', 'Dueno', '70000191', '19000000-0000-0000-0000-000000000001', 'email', false, 0, false),
  ('19000000-0000-0000-0000-0000000000c2', '19000000-0000-0000-0000-0000000000b1', 'Enc', '70000192', '19000000-0000-0000-0000-000000000002', 'pin', false, 0, false),
  ('19000000-0000-0000-0000-0000000000c3', '19000000-0000-0000-0000-0000000000b1', 'Mes', '70000193', '19000000-0000-0000-0000-000000000003', 'pin', false, 0, false),
  ('19000000-0000-0000-0000-0000000000c4', '19000000-0000-0000-0000-0000000000b1', 'Bloqueado', '70000194', '19000000-0000-0000-0000-000000000004', 'pin', false, 5, true),
  ('19000000-0000-0000-0000-0000000000c5', '19000000-0000-0000-0000-0000000000b1', 'Enc dos', '70000195', '19000000-0000-0000-0000-000000000005', 'pin', false, 0, false),
  ('19000000-0000-0000-0000-0000000000c6', '19000000-0000-0000-0000-0000000000b2', 'Enc otro local', '70000196', '19000000-0000-0000-0000-000000000006', 'pin', false, 0, false);
insert into public.staff_roles(local_id, staff_id, role) values
  ('19000000-0000-0000-0000-0000000000b1', '19000000-0000-0000-0000-0000000000c1', 'dueno'),
  ('19000000-0000-0000-0000-0000000000b1', '19000000-0000-0000-0000-0000000000c2', 'encargado'),
  ('19000000-0000-0000-0000-0000000000b1', '19000000-0000-0000-0000-0000000000c3', 'mesero'),
  ('19000000-0000-0000-0000-0000000000b1', '19000000-0000-0000-0000-0000000000c4', 'mesero'),
  ('19000000-0000-0000-0000-0000000000b1', '19000000-0000-0000-0000-0000000000c5', 'encargado'),
  ('19000000-0000-0000-0000-0000000000b2', '19000000-0000-0000-0000-0000000000c6', 'encargado');

-- Encargado
set local role authenticated;
set local request.jwt.claims = '{"sub":"19000000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d1', '19000000-0000-0000-0000-0000000000b1', ' Nuevo ', '70000197', array['mesero', 'cajero'])$$,
  'encargado creates a multi-role waiter');
select throws_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d2', '19000000-0000-0000-0000-0000000000b1', 'Otro', '70000198', array['encargado'])$$,
  'P0001', 'forbidden', 'encargado cannot create an encargado');
select throws_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d2', '19000000-0000-0000-0000-0000000000b1', 'Otro', '70000197', array['mesero'])$$,
  '23505', null, 'phone is unique per local');
select throws_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d2', '19000000-0000-0000-0000-0000000000b1', 'Otro', '123', array['mesero'])$$,
  '23514', null, 'phone must have 8 digits');
select throws_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d2', '19000000-0000-0000-0000-0000000000b1', 'Otro', '70000199', array['dueno'])$$,
  'P0001', 'invalid_state', 'dueno cannot be assigned');
select throws_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d2', '19000000-0000-0000-0000-0000000000b2', 'Otro', '70000199', array['mesero'])$$,
  'P0001', 'forbidden', 'cannot create staff in another local');
select lives_ok($$select public.staff_link_auth('19000000-0000-0000-0000-0000000000d1', '19000000-0000-0000-0000-000000000007')$$, 'link Auth user');

select lives_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d3', '19000000-0000-0000-0000-0000000000b1', 'Provisional', '70000200', array['cocina'])$$, 'provisional row');
select lives_ok($$select public.staff_discard('19000000-0000-0000-0000-0000000000d3')$$, 'discard provisional row');
select lives_ok($$select public.staff_discard('19000000-0000-0000-0000-0000000000d1')$$, 'discard of a linked row is a no-op');

-- Restablecer y desactivar como encargado
select is((select public.staff_reset_pin('19000000-0000-0000-0000-0000000000c4')), '19000000-0000-0000-0000-000000000004'::uuid, 'reset returns the Auth user');
select throws_ok($$select public.staff_reset_pin('19000000-0000-0000-0000-0000000000c5')$$, 'P0001', 'forbidden', 'encargado cannot reset an encargado');
select throws_ok($$select public.staff_reset_pin('19000000-0000-0000-0000-0000000000c2')$$, 'P0001', 'forbidden', 'cannot reset yourself');
select throws_ok($$select public.staff_reset_pin('19000000-0000-0000-0000-0000000000c1')$$, 'P0001', 'forbidden', 'owner is not managed here');
select throws_ok($$select public.staff_reset_pin('19000000-0000-0000-0000-0000000000c6')$$, 'P0001', 'forbidden', 'other local staff is not managed');
select is((select public.staff_deactivate('19000000-0000-0000-0000-0000000000c4')), '19000000-0000-0000-0000-000000000004'::uuid, 'deactivate returns the Auth user');
select is((select public.staff_deactivate('19000000-0000-0000-0000-0000000000c4')), '19000000-0000-0000-0000-000000000004'::uuid, 'repeating it returns the Auth user again');

-- Mesero
set local request.jwt.claims = '{"sub":"19000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d4', '19000000-0000-0000-0000-0000000000b1', 'X', '70000201', array['mesero'])$$,
  'P0001', 'forbidden', 'waiter cannot create staff');
select throws_ok($$select public.staff_deactivate('19000000-0000-0000-0000-0000000000c5')$$, 'P0001', 'forbidden', 'waiter cannot deactivate');

-- Dueño
set local request.jwt.claims = '{"sub":"19000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.staff_create('19000000-0000-0000-0000-0000000000d5', '19000000-0000-0000-0000-0000000000b1', 'Nuevo enc', '70000202', array['encargado'])$$,
  'owner creates an encargado');
select lives_ok($$select public.staff_reset_pin('19000000-0000-0000-0000-0000000000c5')$$, 'owner resets an encargado');

reset role;
select ok((select not locked and failed_pin_attempts = 0 and pin_must_change from public.staff where id = '19000000-0000-0000-0000-0000000000c4'),
  'reset cleared the lock and forced a PIN change');
select ok(exists (select 1 from public.audit_log where action = 'reset_pin' and entity_id = '19000000-0000-0000-0000-0000000000c4'
  and actor_staff_id = '19000000-0000-0000-0000-0000000000c2' and (before ->> 'locked') = 'true')
  and exists (select 1 from public.audit_log where action = 'deactivate_staff' and entity_id = '19000000-0000-0000-0000-0000000000c4')
  and exists (select 1 from public.audit_log where action = 'create_staff' and entity_id = '19000000-0000-0000-0000-0000000000d1'),
  'reset, deactivation and creation are audited with the actor');
select ok((select not active from public.staff where id = '19000000-0000-0000-0000-0000000000c4')
  and not exists (select 1 from public.staff where id = '19000000-0000-0000-0000-0000000000d3')
  and (select count(*) from public.staff_roles where staff_id = '19000000-0000-0000-0000-0000000000d1') = 2,
  'deactivated, provisional row gone, multi-role kept');

select * from finish();
rollback;
