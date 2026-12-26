begin;
select plan(25);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('70000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-70@example.invalid', true),
  ('70000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-70@example.invalid', true),
  ('70000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-70@example.invalid', true),
  ('70000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-70@example.invalid', true),
  ('70000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-70@example.invalid', true),
  ('70000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-70@example.invalid', true),
  ('70000000-0000-0000-0000-000000000007', 'authenticated', 'authenticated', 'u7-70@example.invalid', true);
insert into public.organizations(id, name) values ('70000000-0000-0000-0000-000000000a01', 'Org 70');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode, order_mode) values
  ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000a01', 'Local 70', 'local-70', 'AB7070', 'automatica', 'directo'),
  ('70000000-0000-0000-0000-000000000b02', '70000000-0000-0000-0000-000000000a01', 'Local 70 aprobacion', 'local-70a', 'AB7071', 'automatica', 'aprobacion'),
  ('70000000-0000-0000-0000-000000000b03', '70000000-0000-0000-0000-000000000a01', 'Local 70 pausado', 'local-70p', 'AB7072', 'automatica', 'directo');
-- La organizacion paga; el local 3 tiene su propia suscripcion pausada (tiene prioridad).
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '70000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'local', '70000000-0000-0000-0000-000000000b03', id, 'mensual', 'paused' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind) values
  ('70000000-0000-0000-0000-000000000c01', '70000000-0000-0000-0000-000000000b01', 'Mesero 1', '70000001', 'pin'),
  ('70000000-0000-0000-0000-000000000c02', '70000000-0000-0000-0000-000000000b02', 'Mesero 2', '70000002', 'pin');
insert into public.tables(id, local_id, number) values
  ('70000000-0000-0000-0000-000000000e01', '70000000-0000-0000-0000-000000000b01', 1), ('70000000-0000-0000-0000-000000000e02', '70000000-0000-0000-0000-000000000b01', 2),
  ('70000000-0000-0000-0000-000000000e03', '70000000-0000-0000-0000-000000000b02', 1), ('70000000-0000-0000-0000-000000000e04', '70000000-0000-0000-0000-000000000b03', 1);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000e01', 'open', 'qr', '70000000-0000-0000-0000-000000000c01'),
  ('70000000-0000-0000-0000-000000000f02', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000e02', 'open', 'nfc', null),
  ('70000000-0000-0000-0000-000000000f03', '70000000-0000-0000-0000-000000000b02', '70000000-0000-0000-0000-000000000e03', 'open', 'qr', '70000000-0000-0000-0000-000000000c02'),
  ('70000000-0000-0000-0000-000000000f04', '70000000-0000-0000-0000-000000000b03', '70000000-0000-0000-0000-000000000e04', 'open', 'qr', null);
-- u1 y u2 en la sesion 1; u3 en la 2 (NFC); u4 en la 3 (aprobacion); u5 en la 4 (pausada); u7 sin sesion.
insert into public.session_devices(local_id, session_id, device_uid) values
  ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000001'), ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000002'), ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f02', '70000000-0000-0000-0000-000000000003'), ('70000000-0000-0000-0000-000000000b02', '70000000-0000-0000-0000-000000000f03', '70000000-0000-0000-0000-000000000004'), ('70000000-0000-0000-0000-000000000b03', '70000000-0000-0000-0000-000000000f04', '70000000-0000-0000-0000-000000000005');
insert into public.categories(id, local_id, name, position, active) values
  ('70000000-0000-0000-0000-000000001001', '70000000-0000-0000-0000-000000000b01', 'Platos', 1, true),
  ('70000000-0000-0000-0000-000000001002', '70000000-0000-0000-0000-000000000b02', 'Platos', 1, true),
  ('70000000-0000-0000-0000-000000001003', '70000000-0000-0000-0000-000000000b03', 'Platos', 1, true);
-- A cupo 1; B y C sin cupo (B con extra e ingrediente); D en el local de aprobacion; E en el local pausado.
insert into public.dishes(id, local_id, category_id, name, available, daily_quota, position, active) values
  ('70000000-0000-0000-0000-00000000a001', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000001001', 'A', true, 1, 1, true),
  ('70000000-0000-0000-0000-00000000a002', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000001001', 'B', true, null, 2, true),
  ('70000000-0000-0000-0000-00000000a003', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000001001', 'C', true, null, 3, true),
  ('70000000-0000-0000-0000-00000000a004', '70000000-0000-0000-0000-000000000b02', '70000000-0000-0000-0000-000000001002', 'D', true, null, 1, true),
  ('70000000-0000-0000-0000-00000000a005', '70000000-0000-0000-0000-000000000b03', '70000000-0000-0000-0000-000000001003', 'E', true, null, 1, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('70000000-0000-0000-0000-00000000b001', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-00000000a001', 'Unica', 1000, 1), ('70000000-0000-0000-0000-00000000b002', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-00000000a002', 'Unica', 1000, 1), ('70000000-0000-0000-0000-00000000b003', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-00000000a003', 'Unica', 800, 1),
  ('70000000-0000-0000-0000-00000000b004', '70000000-0000-0000-0000-000000000b02', '70000000-0000-0000-0000-00000000a004', 'Unica', 700, 1), ('70000000-0000-0000-0000-00000000b005', '70000000-0000-0000-0000-000000000b03', '70000000-0000-0000-0000-00000000a005', 'Unica', 600, 1);
insert into public.dish_extras(id, local_id, dish_id, name, price_cents) values ('70000000-0000-0000-0000-00000000d001', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-00000000a002', 'Queso', 200);
insert into public.dish_ingredients(id, local_id, dish_id, name) values ('70000000-0000-0000-0000-00000000d002', '70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-00000000a002', 'Cebolla');

-- u1: B x2 (con extra, sin cebolla, alergeno) y C x1.
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, removed_ingredients, extras, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-00000000a002', '70000000-0000-0000-0000-00000000b002', array['70000000-0000-0000-0000-00000000d002']::uuid[], array['70000000-0000-0000-0000-00000000d001']::uuid[], '{Cebolla}', '[{"name": "Queso", "price_cents": 200}]', 2, 1200, 'sin sal', array['gluten'], now() + interval '5 minutes');
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-00000000a003', '70000000-0000-0000-0000-00000000b003', '{}'::uuid[], '{}'::uuid[], 1, 800, null, '{}'::text[], now() + interval '5 minutes');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table r1 as select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c01') as j;
create temp table r1b as select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c01') as j;
reset role;
select is((select j ->> 'status' from r1), 'pending_confirmation', 'CA-03: the first QR order waits for the waiter');
select is((select count(*)::int from public.order_items where order_id = (select (j ->> 'order_id')::uuid from r1)), 3, 'QA-01: qty 2 plus qty 1 make 3 rows');
select is((select sum(unit_price_cents)::int from public.order_items where order_id = (select (j ->> 'order_id')::uuid from r1)), 3200, 'RN-04: every unit keeps its frozen price');
select is((select count(*)::int from public.cart_items where device_uid = '70000000-0000-0000-0000-000000000001'), 0, 'QA-01: the cart is empty after sending');
select is((select count(*)::int from public.order_items where order_id = (select (j ->> 'order_id')::uuid from r1) and dish_name = 'B' and portion_name = 'Unica'
  and removed_ingredients = '{Cebolla}' and extras = '[{"name": "Queso", "price_cents": 200}]'::jsonb and allergens = '{gluten}' and notes = 'sin sal'
  and unit_price_cents = 1200 and state = 'nuevo' and qty = 1), 2, 'RN-04: names, extras and allergens are copied to each unit');
select is((select (o.source || ':' || coalesce(o.sent_at::text, 'null') || ':' || coalesce(o.device_uid::text, '')) from public.orders o where o.id = (select (j ->> 'order_id')::uuid from r1)),
  'qr:null:70000000-0000-0000-0000-000000000001', 'the order records the source and the device and is not sent yet');
select is((select count(*)::int from public.notifications where staff_id = '70000000-0000-0000-0000-000000000c01' and kind = 'por_confirmar'), 1, 'the assigned waiter gets a por_confirmar notice');
select ok((select r1.j = r1b.j from r1, r1b), 'QA-02: the same key returns the same order id and status');
select is((select count(*)::int from public.orders where idempotency_key = '70000000-0000-0000-0000-000000000c01'), 1, 'QA-02: the same key twice leaves a single order');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c02')$$, 'P0001', 'invalid_state', 'RN-02: an empty cart is invalid_state');
reset role;

-- Confirmado el primero, el siguiente pedido QR va directo a cocina.
update public.table_sessions set first_order_confirmed = true where id = '70000000-0000-0000-0000-000000000f01';
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-00000000a002', '70000000-0000-0000-0000-00000000b002', '{}'::uuid[], '{}'::uuid[], 1, 1000, null, '{}'::text[], now() + interval '5 minutes');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table r2 as select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c02') as j;
reset role;
select is((select j ->> 'status' from r2), 'sent', 'CA-03: a later QR order of a confirmed table is sent');
select ok((select sent_at is not null from public.orders where id = (select (j ->> 'order_id')::uuid from r2)), 'a sent order has sent_at');
select is((select count(*)::int from public.notifications where kind = 'por_confirmar' and staff_id = '70000000-0000-0000-0000-000000000c01'), 1, 'a sent order does not ask the waiter to confirm');
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f02', '70000000-0000-0000-0000-000000000003', '70000000-0000-0000-0000-00000000a003', '70000000-0000-0000-0000-00000000b003', '{}'::uuid[], '{}'::uuid[], 1, 800, null, '{}'::text[], now() + interval '5 minutes');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
create temp table r3 as select public.submit_order('70000000-0000-0000-0000-000000000f02', '70000000-0000-0000-0000-000000000c03') as j;
reset role;
select is((select j ->> 'status' from r3), 'sent', 'CA-03: the first NFC order is sent');
update public.table_sessions set first_order_confirmed = true where id = '70000000-0000-0000-0000-000000000f03';
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b02', '70000000-0000-0000-0000-000000000f03', '70000000-0000-0000-0000-000000000004', '70000000-0000-0000-0000-00000000a004', '70000000-0000-0000-0000-00000000b004', '{}'::uuid[], '{}'::uuid[], 1, 700, null, '{}'::text[], now() + interval '5 minutes');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
create temp table r4 as select public.submit_order('70000000-0000-0000-0000-000000000f03', '70000000-0000-0000-0000-000000000c04') as j;
reset role;
select is((select j ->> 'status' from r4), 'pending_confirmation', 'CA-03: approval mode always waits for the waiter, even on a confirmed table');
select is((select count(*)::int from public.notifications where staff_id = '70000000-0000-0000-0000-000000000c02' and kind = 'por_confirmar'), 1, 'approval mode notifies the assigned waiter');

-- Vencidos: u2 retiene el ultimo cupo de A; el item vencido de u1 ya no esta disponible.
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-00000000a001', '70000000-0000-0000-0000-00000000b001', '{}'::uuid[], '{}'::uuid[], 1, 1000, null, '{}'::text[], now() + interval '5 minutes');
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-00000000a002', '70000000-0000-0000-0000-00000000b002', '{}'::uuid[], '{}'::uuid[], 1, 1000, null, '{}'::text[], now() + interval '5 minutes');
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b01', '70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-00000000a001', '70000000-0000-0000-0000-00000000b001', '{}'::uuid[], '{}'::uuid[], 1, 1000, null, '{}'::text[], now() - interval '1 second');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c05')$$, 'P0001', 'cart_expired', 'QA-03: an expired item without availability gives cart_expired');
reset role;
select is((select count(*)::int from public.cart_items where device_uid = '70000000-0000-0000-0000-000000000001'), 2, 'cart_expired loses nothing: the cart is intact');
select is((select count(*)::int from public.orders where device_uid = '70000000-0000-0000-0000-000000000001'), 2, 'cart_expired creates no order');
delete from public.cart_items where device_uid = '70000000-0000-0000-0000-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table r5 as select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c05') as j;
reset role;
select is((select j ->> 'status' from r5) || ':' || (select count(*)::int from public.cart_items where device_uid = '70000000-0000-0000-0000-000000000001')::text, 'sent:0', 'an expired item that is still available is revalidated and sent');

-- Dispositivo ajeno, suscripcion pausada y sin identidad.
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000007","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c06')$$, 'P0001', 'forbidden', 'a device outside the session cannot submit');
select throws_ok($$select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c01')$$, 'P0001', 'forbidden', 'a foreign device cannot read the order of another key');
reset role;
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, notes, allergens, reserved_until) values ('70000000-0000-0000-0000-000000000b03', '70000000-0000-0000-0000-000000000f04', '70000000-0000-0000-0000-000000000005', '70000000-0000-0000-0000-00000000a005', '70000000-0000-0000-0000-00000000b005', '{}'::uuid[], '{}'::uuid[], 1, 600, null, '{}'::text[], now() + interval '5 minutes');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000000-0000-0000-0000-000000000005","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.submit_order('70000000-0000-0000-0000-000000000f04', '70000000-0000-0000-0000-000000000c07')$$, 'P0001', 'subscription_paused', 'CA-03: a paused subscription gives subscription_paused');
set local request.jwt.claims = '{}';
select throws_ok($$select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c08')$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local role anon;
select throws_ok($$select public.submit_order('70000000-0000-0000-0000-000000000f01', '70000000-0000-0000-0000-000000000c08')$$, '42501', null, 'the anon role cannot execute submit_order');
select * from finish();
rollback;
