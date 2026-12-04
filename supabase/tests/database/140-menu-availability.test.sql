begin;
select plan(12);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('50000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-50@example.invalid', true),
  ('50000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-50@example.invalid', true),
  ('50000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-50@example.invalid', false),
  ('50000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-50@example.invalid', true);
insert into public.organizations(id, name) values ('50000000-0000-0000-0000-000000000a01', 'Org 50');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode) values
  ('50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000a01', 'Local 50', 'local-50', 'AB5050', 'automatica'),
  ('50000000-0000-0000-0000-000000000b02', '50000000-0000-0000-0000-000000000a01', 'Local 50 otro', 'local-50o', 'AB5051', 'automatica');
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind, pin_must_change, failed_pin_attempts, locked) values
  ('50000000-0000-0000-0000-000000000c03', '50000000-0000-0000-0000-000000000b01', 'Staff 3', '70000053', '50000000-0000-0000-0000-000000000003', 'pin', false, 0, false);
insert into public.staff_roles(local_id, staff_id, role) values
  ('50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000c03', 'mesero');
insert into public.tables(id, local_id, number) values
  ('50000000-0000-0000-0000-000000000e01', '50000000-0000-0000-0000-000000000b01', 1),
  ('50000000-0000-0000-0000-000000000e02', '50000000-0000-0000-0000-000000000b01', 2),
  ('50000000-0000-0000-0000-000000000e03', '50000000-0000-0000-0000-000000000b02', 1);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, closed_at) values
  ('50000000-0000-0000-0000-000000000f01', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000e01', 'open', 'qr', null),
  ('50000000-0000-0000-0000-000000000f02', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000e02', 'closed', 'qr', now()),
  ('50000000-0000-0000-0000-000000000f03', '50000000-0000-0000-0000-000000000b02', '50000000-0000-0000-0000-000000000e03', 'open', 'qr', null);
-- u1: sesión abierta del local 1; u4: sesión cerrada del local 1; u2: sin sesión.
insert into public.session_devices(local_id, session_id, device_uid) values
  ('50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000f01', '50000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000f02', '50000000-0000-0000-0000-000000000004');
insert into public.categories(id, local_id, name, position, active) values
  ('50000000-0000-0000-0000-000000001001', '50000000-0000-0000-0000-000000000b01', 'Platos', 1, true),
  ('50000000-0000-0000-0000-000000001002', '50000000-0000-0000-0000-000000000b02', 'Otros', 1, true);
-- A cupo 5; B cupo 2 agotado; C sin cupo; D apagado; E inactivo; X de otro local.
insert into public.dishes(id, local_id, category_id, name, available, daily_quota, position, active) values
  ('50000000-0000-0000-0000-00000000a001', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000001001', 'A', true, 5, 1, true),
  ('50000000-0000-0000-0000-00000000a002', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000001001', 'B', true, 2, 2, true),
  ('50000000-0000-0000-0000-00000000a003', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000001001', 'C', true, null, 3, true),
  ('50000000-0000-0000-0000-00000000a004', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000001001', 'D', false, null, 4, true),
  ('50000000-0000-0000-0000-00000000a005', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000001001', 'E', true, null, 5, false),
  ('50000000-0000-0000-0000-00000000a006', '50000000-0000-0000-0000-000000000b02', '50000000-0000-0000-0000-000000001002', 'X', true, null, 1, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('50000000-0000-0000-0000-00000000b001', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-00000000a001', 'Única', 1000, 1);
insert into public.orders(id, local_id, session_id, source, status, idempotency_key) values
  ('50000000-0000-0000-0000-000000002001', '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000f01', 'qr', 'sent', gen_random_uuid());
-- A: 2 vendidos hoy cuentan; anulado, rechazado y uno de hace dos días no. B: 2 vendidos.
insert into public.order_items(local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state, created_at)
select '50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000f01', '50000000-0000-0000-0000-000000002001',
  v.dish::uuid, 'Plato', 'Única', '{}', '[]', 1000, '{}', v.state, now() - v.age
from (values
  ('50000000-0000-0000-0000-00000000a001', 'nuevo', interval '0'),
  ('50000000-0000-0000-0000-00000000a001', 'entregado', interval '0'),
  ('50000000-0000-0000-0000-00000000a001', 'anulado', interval '0'),
  ('50000000-0000-0000-0000-00000000a001', 'rechazado', interval '0'),
  ('50000000-0000-0000-0000-00000000a001', 'nuevo', interval '2 days'),
  ('50000000-0000-0000-0000-00000000a002', 'nuevo', interval '0'),
  ('50000000-0000-0000-0000-00000000a002', 'preparando', interval '0')
) as v(dish, state, age);
-- Reservas de A: una vigente (1) y una vencida.
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, qty, unit_price_cents, reserved_until) values
  ('50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000f01', '50000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-00000000a001', '50000000-0000-0000-0000-00000000b001', 1, 1000, now() + interval '5 minutes'),
  ('50000000-0000-0000-0000-000000000b01', '50000000-0000-0000-0000-000000000f01', '50000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-00000000a001', '50000000-0000-0000-0000-00000000b001', 1, 1000, now() - interval '1 minute');

set local role authenticated;
set local request.jwt.claims = '{"sub":"50000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table m as select * from public.menu_availability('50000000-0000-0000-0000-000000000b01');
select is((select remaining from m where dish_id = '50000000-0000-0000-0000-00000000a001'), 2, 'RN-01: quota 5 - 2 sold (void, rejected and old day excluded) - 1 live reservation');
select ok((select available from m where dish_id = '50000000-0000-0000-0000-00000000a001'), 'a dish with remaining stock is available');
select ok((select remaining = 0 and not available from m where dish_id = '50000000-0000-0000-0000-00000000a002'), 'a sold-out quota gives remaining 0 and unavailable');
select ok((select remaining is null and available from m where dish_id = '50000000-0000-0000-0000-00000000a003'), 'no quota: remaining is null and available');
select ok((select not available from m where dish_id = '50000000-0000-0000-0000-00000000a004'), 'a dish switched off is unavailable');
select is((select count(*)::int from m), 4, 'inactive dishes and other locals are not returned');
set local request.jwt.claims = '{"sub":"50000000-0000-0000-0000-000000000003","role":"authenticated"}';
select lives_ok($$select * from public.menu_availability('50000000-0000-0000-0000-000000000b01')$$, 'staff of the local can read');
select throws_ok($$select * from public.menu_availability('50000000-0000-0000-0000-000000000b02')$$, 'P0001', 'forbidden', 'staff of another local cannot read');
set local request.jwt.claims = '{"sub":"50000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select throws_ok($$select * from public.menu_availability('50000000-0000-0000-0000-000000000b01')$$, 'P0001', 'forbidden', 'a device without a session cannot read');
set local request.jwt.claims = '{"sub":"50000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select throws_ok($$select * from public.menu_availability('50000000-0000-0000-0000-000000000b01')$$, 'P0001', 'forbidden', 'a device of a closed session cannot read');
set local request.jwt.claims = '{}';
select throws_ok($$select * from public.menu_availability('50000000-0000-0000-0000-000000000b01')$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local role anon;
select throws_ok($$select * from public.menu_availability('50000000-0000-0000-0000-000000000b01')$$, '42501', null, 'the anon role cannot execute menu_availability');
select * from finish();
rollback;
