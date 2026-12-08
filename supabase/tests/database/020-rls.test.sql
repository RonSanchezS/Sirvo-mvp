begin;
select plan(34);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('21000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', null, true),
  ('21000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'mesero@pruebas.invalid', false),
  ('21000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'cocina@pruebas.invalid', false),
  ('21000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'encargado@pruebas.invalid', false),
  ('21000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'admin@pruebas.invalid', false);

insert into public.organizations (id, name) values ('22000000-0000-0000-0000-000000000001', 'Organización de prueba');
insert into public.locals (id, org_id, name, slug, staff_code, active) values
  ('23000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000001', 'Local A', 'prueba-a', 'TA0001', true),
  ('23000000-0000-0000-0000-000000000002', '22000000-0000-0000-0000-000000000001', 'Local B', 'prueba-b', 'TB0002', true),
  ('23000000-0000-0000-0000-000000000003', '22000000-0000-0000-0000-000000000001', 'Local inactivo', 'prueba-c', 'TC0003', false);
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '22000000-0000-0000-0000-000000000001', id, 'mensual', 'active'
from public.plans where key = 'entrada';

insert into public.staff (id, local_id, name, phone, auth_user_id, login_kind, locked, failed_pin_attempts) values
  ('24000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000001', 'Mesero A',
    '70000002', '21000000-0000-0000-0000-000000000002', 'pin', true, 5),
  ('24000000-0000-0000-0000-000000000003', '23000000-0000-0000-0000-000000000001', 'Cocina A',
    '70000003', '21000000-0000-0000-0000-000000000003', 'pin', false, 0),
  ('24000000-0000-0000-0000-000000000004', '23000000-0000-0000-0000-000000000001', 'Encargado A',
    '70000004', '21000000-0000-0000-0000-000000000004', 'pin', false, 0);
insert into public.staff_roles (local_id, staff_id, role)
select local_id, id, case name when 'Mesero A' then 'mesero' when 'Cocina A' then 'cocina' else 'encargado' end
from public.staff where local_id = '23000000-0000-0000-0000-000000000001';
insert into public.sirvo_admins (user_id) values ('21000000-0000-0000-0000-000000000005');

insert into public.tables (id, local_id, number) values
  ('25000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', 1),
  ('25000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000001', 2),
  ('25000000-0000-0000-0000-000000000003', '23000000-0000-0000-0000-000000000002', 1);
insert into public.table_sessions (id, local_id, table_id, status, opened_via) values
  ('26000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001',
    '25000000-0000-0000-0000-000000000001', 'open', 'qr'),
  ('26000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000001',
    '25000000-0000-0000-0000-000000000002', 'open', 'qr'),
  ('26000000-0000-0000-0000-000000000003', '23000000-0000-0000-0000-000000000002',
    '25000000-0000-0000-0000-000000000003', 'open', 'qr');
insert into public.session_devices (local_id, session_id, device_uid) values
  ('23000000-0000-0000-0000-000000000001', '26000000-0000-0000-0000-000000000001',
    '21000000-0000-0000-0000-000000000001');
insert into public.orders (local_id, session_id, source, status, idempotency_key)
select local_id, id, 'qr', 'sent', gen_random_uuid() from public.table_sessions
where id in (
  '26000000-0000-0000-0000-000000000001',
  '26000000-0000-0000-0000-000000000002',
  '26000000-0000-0000-0000-000000000003'
);
insert into public.fiscal_data (local_id, session_id, nit_ci, razon_social)
select local_id, id, '1234', 'Pruebas' from public.table_sessions
where id in ('26000000-0000-0000-0000-000000000001', '26000000-0000-0000-0000-000000000002');
insert into public.categories (id, local_id, name, position, active) values
  ('27000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', 'Platos activos', 1, true),
  ('27000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000001', 'Platos ocultos', 2, false);
insert into public.dishes (id, local_id, category_id, name, position) values
  ('28000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001',
    '27000000-0000-0000-0000-000000000001', 'Plato activo', 1),
  ('28000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000001',
    '27000000-0000-0000-0000-000000000002', 'Plato oculto', 2);
insert into public.dish_portions (id, local_id, dish_id, name, price_cents, position) values
  ('29000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001',
    '28000000-0000-0000-0000-000000000001', 'Única', 1000, 1);
insert into public.zones (id, local_id, name) values
  ('2a000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', 'Zona A');

select throws_ok(
  $$insert into public.tables (local_id, number, zone_id)
    select '23000000-0000-0000-0000-000000000002', 99, id from public.zones
    where id = '2a000000-0000-0000-0000-000000000001'$$,
  '23503', null, 'a zone in another local cannot be associated with a table'
);

set local role anon;
select is((select count(id) from public.locals where slug in ('prueba-a', 'prueba-b', 'prueba-c')),
  2::bigint, 'unauthenticated visitors see only active locals');
select lives_ok($$select id, name, slug from public.locals$$, 'public local columns can be selected');
select throws_ok($$select staff_code from public.locals$$, '42501', null, 'staff code is not public');
select throws_ok($$select day_close_time from public.locals$$, '42501', null, 'settings are not public');
select is((select count(*) from public.dishes where id in (
  '28000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-000000000002'
)), 1::bigint, 'dishes in inactive categories are hidden');
select throws_ok($$select qr_token from public.tables$$, '42501', null, 'unauthenticated visitors cannot read table tokens');
-- Reconexión: sin JWT las lecturas del comensal y del salón salen como anon y fallan con 42501 (logs del 6-7 dic).
select throws_ok($$select id from public.orders$$, '42501', null, 'without a session orders are denied, not empty');
select throws_ok($$select id from public.order_items$$, '42501', null, 'without a session order items are denied');
select throws_ok($$select id from public.table_sessions$$, '42501', null, 'without a session table sessions are denied');
select throws_ok($$select id from public.waiter_calls$$, '42501', null, 'without a session waiter calls are denied');

set local role authenticated;
set local request.jwt.claims = '{"sub":"21000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select results_eq($$select session_id from public.orders$$,
  array['26000000-0000-0000-0000-000000000001'::uuid], 'anonymous diner sees only their session orders');
select results_eq($$select session_id from public.fiscal_data$$,
  array['26000000-0000-0000-0000-000000000001'::uuid], 'anonymous diner sees fiscal data only for their session');
select is_empty($$select id from public.tables$$, 'anonymous diner cannot list tables');
select throws_ok($$insert into public.orders default values$$, '42501', null, 'client cannot insert an order');
select throws_ok($$insert into public.payments default values$$, '42501', null, 'client cannot insert a payment');

set local request.jwt.claims = '{"sub":"21000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is_empty($$select id from public.orders where local_id = '23000000-0000-0000-0000-000000000002'$$,
  'waiter has no access to orders in another local');
select is_empty($$select id from public.fiscal_data$$, 'waiter cannot read fiscal data');
select throws_ok($$select locked from public.staff$$, '42501', null, 'staff cannot read lock flags directly');
select is_empty($$select id from public.staff_manager_status_v$$, 'waiter cannot read manager-only PIN metadata');
select is_empty($$select id from public.local_manager_settings_v$$, 'waiter cannot read staff codes');

set local request.jwt.claims = '{"sub":"21000000-0000-0000-0000-000000000003","role":"authenticated"}';
select lives_ok($$update public.dishes set name = 'No permitido'
  where id = '28000000-0000-0000-0000-000000000001'$$, 'kitchen update is filtered by RLS');
select results_eq($$select name from public.dishes where id = '28000000-0000-0000-0000-000000000001'$$,
  array['Plato activo'::text], 'kitchen cannot edit dishes');
select is_empty($$select session_id from public.session_balance_v$$, 'kitchen cannot see partial balances');

set local request.jwt.claims = '{"sub":"21000000-0000-0000-0000-000000000004","role":"authenticated"}';
select lives_ok($$update public.dishes set name = 'Permitido'
  where id = '28000000-0000-0000-0000-000000000001'$$, 'manager update with writable subscription succeeds');
select results_eq($$select name from public.dishes where id = '28000000-0000-0000-0000-000000000001'$$,
  array['Permitido'::text], 'manager update was applied');
select results_eq($$select failed_pin_attempts from public.staff_manager_status_v
  where id = '24000000-0000-0000-0000-000000000002'$$, array[5], 'manager can read staff lock metadata');
select results_eq($$select staff_code from public.local_manager_settings_v$$,
  array['TA0001'::text], 'manager can read staff code only for their local');
select lives_ok($$update public.dish_portions set price_cents = 1500
  where id = '29000000-0000-0000-0000-000000000001'$$, 'manager price update succeeds');

set local request.jwt.claims = '{"sub":"21000000-0000-0000-0000-000000000005","role":"authenticated"}';
select is((select count(*) from public.orders where local_id in (
  '23000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000002'
)), 3::bigint, 'Sirvo admin can see operational rows across locals');
select throws_ok($$select id from public.audit_log$$, '42501', null, 'the audit log is not readable even by app admins');

reset role;
update public.subscriptions set status = 'paused'
where payer_type = 'org' and payer_id = '22000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"21000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$update public.dishes set name = 'Pausado'
  where id = '28000000-0000-0000-0000-000000000001'$$, 'P0001', 'read_only',
  'a paused subscription blocks catalog changes even by a manager');

reset role;
select results_eq($$select before ->> 'price_cents', after ->> 'price_cents', actor_user_id
  from public.audit_log where entity_id = '29000000-0000-0000-0000-000000000001'$$,
  $$values ('1000'::text, '1500'::text, '21000000-0000-0000-0000-000000000004'::uuid)$$,
  'price audit captures old price, new price and actor');
select throws_ok($$update public.audit_log set reason = 'rewrite'$$, '42501',
  'audit_log is append-only', 'audit log entries cannot be rewritten');

select * from finish();
rollback;
