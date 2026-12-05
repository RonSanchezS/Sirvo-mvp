begin;
select plan(48);

-- Local b01: u1 -> c01 mesero, u2 -> c02 encargado, u3 -> c03 dueño, u4 -> c04 cajero, u5 -> c05 cocina.
-- Local b02: u6 -> c11 mesero. u9 es un comensal anónimo.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('a5000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a5@example.invalid', false),
  ('a5000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a5@example.invalid', false),
  ('a5000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-a5@example.invalid', false),
  ('a5000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-a5@example.invalid', false),
  ('a5000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-a5@example.invalid', false),
  ('a5000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-a5@example.invalid', false),
  ('a5000000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'u9-a5@example.invalid', true);
insert into public.organizations(id, name) values ('a5000000-0000-0000-0000-000000000a01', 'Org a5');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000a01', 'Local a5', 'local-a5', 'WT5000'),
  ('a5000000-0000-0000-0000-000000000b02', 'a5000000-0000-0000-0000-000000000a01', 'Local a5 otro', 'local-a5b', 'WT5001');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', 'a5000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('a5000000-0000-0000-0000-000000000c01', 'a5000000-0000-0000-0000-000000000b01', 'Mesero', '95000001', 'pin', 'a5000000-0000-0000-0000-000000000001'),
  ('a5000000-0000-0000-0000-000000000c02', 'a5000000-0000-0000-0000-000000000b01', 'Encargado', '95000002', 'pin', 'a5000000-0000-0000-0000-000000000002'),
  ('a5000000-0000-0000-0000-000000000c03', 'a5000000-0000-0000-0000-000000000b01', 'Dueño', '95000003', 'pin', 'a5000000-0000-0000-0000-000000000003'),
  ('a5000000-0000-0000-0000-000000000c04', 'a5000000-0000-0000-0000-000000000b01', 'Cajero', '95000004', 'pin', 'a5000000-0000-0000-0000-000000000004'),
  ('a5000000-0000-0000-0000-000000000c05', 'a5000000-0000-0000-0000-000000000b01', 'Cocina', '95000005', 'pin', 'a5000000-0000-0000-0000-000000000005'),
  ('a5000000-0000-0000-0000-000000000c11', 'a5000000-0000-0000-0000-000000000b02', 'Mesero otro', '95000011', 'pin', 'a5000000-0000-0000-0000-000000000006');
insert into public.staff_roles(local_id, staff_id, role) values
  ('a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000c01', 'mesero'),
  ('a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000c02', 'encargado'),
  ('a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000c03', 'dueno'),
  ('a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000c04', 'cajero'),
  ('a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000c05', 'cocina'),
  ('a5000000-0000-0000-0000-000000000b02', 'a5000000-0000-0000-0000-000000000c11', 'mesero');
insert into public.tables(id, local_id, number, active) values
  ('a5000000-0000-0000-0000-000000000e01', 'a5000000-0000-0000-0000-000000000b01', 1, true),
  ('a5000000-0000-0000-0000-000000000e02', 'a5000000-0000-0000-0000-000000000b01', 2, true),
  ('a5000000-0000-0000-0000-000000000e03', 'a5000000-0000-0000-0000-000000000b01', 3, true),
  ('a5000000-0000-0000-0000-000000000e05', 'a5000000-0000-0000-0000-000000000b01', 5, true),
  ('a5000000-0000-0000-0000-000000000e06', 'a5000000-0000-0000-0000-000000000b01', 6, false),
  ('a5000000-0000-0000-0000-000000000e11', 'a5000000-0000-0000-0000-000000000b02', 1, true);
-- f01 QR abierta sin confirmar (de c01); f02 cerrada; f03 QR abierta sin confirmar (para el pedido del mesero); f11 en b02.
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id, closed_at) values
  ('a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000e01', 'open', 'qr', 'a5000000-0000-0000-0000-000000000c01', null),
  ('a5000000-0000-0000-0000-000000000f02', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000e02', 'closed', 'qr', 'a5000000-0000-0000-0000-000000000c01', now()),
  ('a5000000-0000-0000-0000-000000000f03', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000e05', 'open', 'qr', 'a5000000-0000-0000-0000-000000000c01', null),
  ('a5000000-0000-0000-0000-000000000f11', 'a5000000-0000-0000-0000-000000000b02', 'a5000000-0000-0000-0000-000000000e11', 'open', 'qr', 'a5000000-0000-0000-0000-000000000c11', null);
insert into public.session_devices(local_id, session_id, device_uid) values
  ('a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000009');
insert into public.categories(id, local_id, name, position, active) values
  ('a5000000-0000-0000-0000-000000001001', 'a5000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
-- d01 sin cupo (con extra e ingrediente); d02 con cupo 2.
insert into public.dishes(id, local_id, category_id, name, available, daily_quota, position, active) values
  ('a5000000-0000-0000-0000-00000000d001', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000001001', 'Sopa', true, null, 1, true),
  ('a5000000-0000-0000-0000-00000000d002', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000001001', 'Pique', true, 2, 2, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('a5000000-0000-0000-0000-00000000b001', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-00000000d001', 'Unica', 1000, 1),
  ('a5000000-0000-0000-0000-00000000b002', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-00000000d002', 'Unica', 2000, 1);
insert into public.dish_extras(id, local_id, dish_id, name, price_cents) values
  ('a5000000-0000-0000-0000-00000000e001', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-00000000d001', 'Queso', 300);
insert into public.dish_ingredients(id, local_id, dish_id, name) values
  ('a5000000-0000-0000-0000-00000000c001', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-00000000d001', 'Cebolla');
-- o01 pendiente en f01; o03 enviado en f01; o11 pendiente en b02.
insert into public.orders(id, local_id, session_id, device_uid, source, status, idempotency_key, sent_at) values
  ('a5000000-0000-0000-0000-000000000d01', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000009', 'qr', 'pending_confirmation', 'a5000000-0000-0000-0000-000000000ee1', null),
  ('a5000000-0000-0000-0000-000000000d03', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000009', 'qr', 'sent', 'a5000000-0000-0000-0000-000000000ee3', now()),
  ('a5000000-0000-0000-0000-000000000d11', 'a5000000-0000-0000-0000-000000000b02', 'a5000000-0000-0000-0000-000000000f11', 'a5000000-0000-0000-0000-000000000009', 'qr', 'pending_confirmation', 'a5000000-0000-0000-0000-000000000ee4', null);
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('a5000000-0000-0000-0000-000000000101', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000d01', 'a5000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'nuevo'),
  ('a5000000-0000-0000-0000-000000000103', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000d03', 'a5000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'preparando'),
  ('a5000000-0000-0000-0000-000000000104', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000d03', 'a5000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'rechazado');
insert into public.waiter_calls(id, local_id, session_id, device_uid) values
  ('a5000000-0000-0000-0000-000000000ca1', 'a5000000-0000-0000-0000-000000000b01', 'a5000000-0000-0000-0000-000000000f01', 'a5000000-0000-0000-0000-000000000009'),
  ('a5000000-0000-0000-0000-000000000cb1', 'a5000000-0000-0000-0000-000000000b02', 'a5000000-0000-0000-0000-000000000f11', 'a5000000-0000-0000-0000-000000000009');

-- Instalación (2).
select ok(has_function_privilege('authenticated', 'public.resolve_call(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.confirm_order(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.void_item(uuid, text)', 'execute')
  and has_function_privilege('authenticated', 'public.staff_submit_order(uuid, jsonb, uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.staff_open_table(uuid)', 'execute'), 'authenticated can call the waiter RPCs');
select ok(not has_function_privilege('anon', 'public.resolve_call(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.confirm_order(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.void_item(uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.staff_submit_order(uuid, jsonb, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.staff_open_table(uuid)', 'execute'), 'anon cannot call the waiter RPCs');

-- Tópico del salón (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(private.can_listen('local:a5000000-0000-0000-0000-000000000b01:floor'), 'a waiter can listen to the floor topic');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select is(private.can_listen('local:a5000000-0000-0000-0000-000000000b01:floor'), false, 'the kitchen cannot listen to the floor topic');
reset role;

-- QA-02 resolve_call (6).
delete from realtime.messages;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.resolve_call('a5000000-0000-0000-0000-000000000ca1')$$, 'P0001', 'forbidden', 'the kitchen cannot resolve a call');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.resolve_call('a5000000-0000-0000-0000-000000000ca1')$$, 'P0001', 'forbidden', 'a cashier cannot resolve a call');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000006","role":"authenticated"}';
select throws_ok($$select public.resolve_call('a5000000-0000-0000-0000-000000000ca1')$$, 'P0001', 'forbidden', 'a waiter of another local cannot resolve the call');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.resolve_call('a5000000-0000-0000-0000-000000000ca1');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000002","role":"authenticated"}';
select public.resolve_call('a5000000-0000-0000-0000-000000000ca1');
reset role;
select is((select (resolved_at is not null)::text || ':' || resolved_by::text from public.waiter_calls where id = 'a5000000-0000-0000-0000-000000000ca1'),
  'true:a5000000-0000-0000-0000-000000000c01', 'CA-02: the waiter resolves the call');
select is((select count(*)::int from public.waiter_calls where id = 'a5000000-0000-0000-0000-000000000ca1' and resolved_by = 'a5000000-0000-0000-0000-000000000c01'), 1,
  'resolving again is a no-op that keeps the first resolver');
select is((select payload from realtime.messages where topic = 'local:a5000000-0000-0000-0000-000000000b01:floor'),
  '{"type":"waiter_calls","id":"a5000000-0000-0000-0000-000000000ca1"}'::jsonb, 'D17: the floor topic gets a minimal notice');

-- QA-02 confirm_order (8).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.confirm_order('a5000000-0000-0000-0000-000000000d01')$$, 'P0001', 'forbidden', 'RN-02: a cashier cannot confirm');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.confirm_order('a5000000-0000-0000-0000-000000000d01')$$, 'P0001', 'forbidden', 'RN-02: the kitchen cannot confirm');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.confirm_order('a5000000-0000-0000-0000-000000000d11')$$, 'P0001', 'forbidden', 'a waiter cannot confirm in another local');
select is(public.confirm_order('a5000000-0000-0000-0000-000000000d01'),
  '{"order_id":"a5000000-0000-0000-0000-000000000d01","status":"sent","changed":true}'::jsonb, 'CA-02: the waiter confirms the order');
select is(public.confirm_order('a5000000-0000-0000-0000-000000000d01') ->> 'changed', 'false', 'D19: confirming twice is a no-op');
reset role;
select is((select status || ':' || (sent_at is not null)::text || ':' || confirmed_by::text from public.orders where id = 'a5000000-0000-0000-0000-000000000d01'),
  'sent:true:a5000000-0000-0000-0000-000000000c01', 'RN-02: the order goes to the kitchen with who confirmed it');
select ok((select first_order_confirmed from public.table_sessions where id = 'a5000000-0000-0000-0000-000000000f01'), 'RN-02: the first order is marked confirmed');
select is((select count(*)::int from public.audit_log where action = 'confirm_order' and entity_id = 'a5000000-0000-0000-0000-000000000d01'
  and actor_staff_id = 'a5000000-0000-0000-0000-000000000c01' and before ->> 'status' = 'pending_confirmation' and after ->> 'status' = 'sent'), 1,
  'RN-02: the confirmation is audited once');

-- QA-02 void_item (11).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.void_item('a5000000-0000-0000-0000-000000000101')$$, 'P0001', 'reason_required', 'RN-03: voiding without a reason fails');
select throws_ok($$select public.void_item('a5000000-0000-0000-0000-000000000101', '   ')$$, 'P0001', 'reason_required', 'RN-03: a blank reason fails');
select throws_ok($$select public.void_item('a5000000-0000-0000-0000-000000000103', 'Se equivocó')$$, 'P0001', 'forbidden', 'RN-03: a waiter cannot void an item in preparation');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.void_item('a5000000-0000-0000-0000-000000000101', 'x')$$, 'P0001', 'forbidden', 'RN-03: the kitchen cannot void');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.void_item('a5000000-0000-0000-0000-000000000101', ' Pidió otro ');
reset role;
select is((select state || ':' || void_reason || ':' || voided_by::text || ':' || (voided_at is not null)::text from public.order_items where id = 'a5000000-0000-0000-0000-000000000101'),
  'anulado:Pidió otro:a5000000-0000-0000-0000-000000000c01:true', 'CA-02: the waiter voids a new item with its reason');
select is((select count(*)::int from public.audit_log where action = 'void_item' and entity_id = 'a5000000-0000-0000-0000-000000000101'
  and reason = 'Pidió otro' and before ->> 'state' = 'nuevo' and after ->> 'state' = 'anulado'), 1, 'RN-03: the void is audited with its reason');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.void_item('a5000000-0000-0000-0000-000000000103')$$, 'P0001', 'reason_required', 'RN-03: the encargado also needs a reason');
select lives_ok($$select public.void_item('a5000000-0000-0000-0000-000000000103', 'Cliente se fue')$$, 'RN-03: the encargado voids an item in preparation');
select lives_ok($$select public.void_item('a5000000-0000-0000-0000-000000000101', 'Otra vez')$$, 'D19: voiding an already voided item is a no-op');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.void_item('a5000000-0000-0000-0000-000000000104', 'x')$$, 'P0001', 'invalid_state', 'a rejected item cannot be voided');
reset role;
select is((select state || ':' || void_reason from public.order_items where id = 'a5000000-0000-0000-0000-000000000103'),
  'anulado:Cliente se fue', 'the item in preparation is voided');

-- QA-03 staff_submit_order (12).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.staff_submit_order('a5000000-0000-0000-0000-000000000f03',
  '[{"dish_id":"a5000000-0000-0000-0000-00000000d001","portion_id":"a5000000-0000-0000-0000-00000000b001","qty":1}]', 'a5000000-0000-0000-0000-000000000ee5')$$,
  'P0001', 'forbidden', 'a cashier cannot place a waiter order');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
create temp table s1 as select public.staff_submit_order('a5000000-0000-0000-0000-000000000f03', $j$[
  {"dish_id":"a5000000-0000-0000-0000-00000000d001","portion_id":"a5000000-0000-0000-0000-00000000b001","qty":2,
   "removed":["a5000000-0000-0000-0000-00000000c001"],"extras":["a5000000-0000-0000-0000-00000000e001"],"notes":"sin sal","allergens":["gluten"]},
  {"dish_id":"a5000000-0000-0000-0000-00000000d002","portion_id":"a5000000-0000-0000-0000-00000000b002","qty":1}]$j$::jsonb,
  'a5000000-0000-0000-0000-000000000ee6') as j;
create temp table s2 as select public.staff_submit_order('a5000000-0000-0000-0000-000000000f03', $j$[
  {"dish_id":"a5000000-0000-0000-0000-00000000d001","portion_id":"a5000000-0000-0000-0000-00000000b001","qty":2}]$j$::jsonb,
  'a5000000-0000-0000-0000-000000000ee6') as j;
reset role;
select is((select j ->> 'status' from s1), 'sent', 'RN-04: the waiter order goes straight to sent');
select is((select count(*)::int || ':' || sum(unit_price_cents)::int from public.order_items where order_id = (select (j ->> 'order_id')::uuid from s1) and state = 'nuevo'),
  '3:4600', 'QA-03: qty 2 plus qty 1 make 3 units with frozen prices');
select is((select count(*)::int from public.order_items where order_id = (select (j ->> 'order_id')::uuid from s1) and dish_name = 'Sopa'
  and removed_ingredients = '{Cebolla}' and extras = '[{"name": "Queso", "price_cents": 300}]'::jsonb and allergens = '{gluten}' and notes = 'sin sal'),
  2, 'names, extras, allergens and notes are copied to each unit');
select is((select source || ':' || coalesce(device_uid::text, 'null') || ':' || staff_id::text || ':' || (sent_at is not null)::text
  from public.orders where id = (select (j ->> 'order_id')::uuid from s1)),
  'mesero:null:a5000000-0000-0000-0000-000000000c01:true', 'QA-03: source mesero, no device, the waiter and sent_at are recorded');
select ok((select s1.j = s2.j from s1, s2), 'QA-03: the repeated key returns the same order');
select is((select count(*)::int from public.orders where idempotency_key = 'a5000000-0000-0000-0000-000000000ee6'), 1, 'QA-03: the repeated key leaves no duplicate');
select ok((select first_order_confirmed from public.table_sessions where id = 'a5000000-0000-0000-0000-000000000f03'),
  'a waiter order counts as the confirmed first order');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.staff_submit_order('a5000000-0000-0000-0000-000000000f03',
  '[{"dish_id":"a5000000-0000-0000-0000-00000000d001","portion_id":"a5000000-0000-0000-0000-00000000b001","qty":0}]', 'a5000000-0000-0000-0000-000000000ee7')$$,
  'P0001', 'invalid_state', 'qty 0 is invalid');
select throws_ok($$select public.staff_submit_order('a5000000-0000-0000-0000-000000000f03',
  '[{"dish_id":"a5000000-0000-0000-0000-00000000d001","portion_id":"a5000000-0000-0000-0000-00000000b002","qty":1}]', 'a5000000-0000-0000-0000-000000000ee8')$$,
  'P0001', 'invalid_state', 'a portion of another dish is invalid');
select throws_ok($$select public.staff_submit_order('a5000000-0000-0000-0000-000000000f03', '[]', 'a5000000-0000-0000-0000-000000000ee9')$$,
  'P0001', 'invalid_state', 'an empty order is invalid');
select throws_ok($$select public.staff_submit_order('a5000000-0000-0000-0000-000000000f03',
  '[{"dish_id":"a5000000-0000-0000-0000-00000000d002","portion_id":"a5000000-0000-0000-0000-00000000b002","qty":2}]', 'a5000000-0000-0000-0000-00000000ee10')$$,
  'P0001', 'insufficient_availability', 'the daily quota is respected');
select throws_ok($$select public.staff_submit_order('a5000000-0000-0000-0000-000000000f02',
  '[{"dish_id":"a5000000-0000-0000-0000-00000000d001","portion_id":"a5000000-0000-0000-0000-00000000b001","qty":1}]', 'a5000000-0000-0000-0000-00000000ee11')$$,
  'P0001', 'invalid_state', 'a closed session cannot receive orders');
reset role;

-- QA-03 staff_open_table (6).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.staff_open_table('a5000000-0000-0000-0000-000000000e03')$$, 'P0001', 'forbidden', 'a cashier cannot open a table');
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.staff_open_table('a5000000-0000-0000-0000-000000000e06')$$, 'P0001', 'not_found', 'an inactive table cannot be opened');
create temp table t1 as select public.staff_open_table('a5000000-0000-0000-0000-000000000e03') as j;
create temp table t2 as select public.staff_open_table('a5000000-0000-0000-0000-000000000e03') as j;
reset role;
select is((select j ->> 'created' from t1), 'true', 'CA-03: the waiter opens a free table');
select is((select opened_via || ':' || status || ':' || assigned_staff_id::text from public.table_sessions where id = (select (j ->> 'session_id')::uuid from t1)),
  'mesero:open:a5000000-0000-0000-0000-000000000c01', 'RN-04: the session is opened via mesero and assigned to the waiter');
select is((select (t2.j ->> 'session_id') || ':' || (t2.j ->> 'created') from t2), (select (j ->> 'session_id') || ':false' from t1),
  'opening twice returns the same session');

-- Un comensal que se une después pide sin esperar confirmación.
insert into public.session_devices(local_id, session_id, device_uid)
select 'a5000000-0000-0000-0000-000000000b01', (j ->> 'session_id')::uuid, 'a5000000-0000-0000-0000-000000000009' from t1;
insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, qty, unit_price_cents, reserved_until)
select 'a5000000-0000-0000-0000-000000000b01', (j ->> 'session_id')::uuid, 'a5000000-0000-0000-0000-000000000009',
  'a5000000-0000-0000-0000-00000000d001', 'a5000000-0000-0000-0000-00000000b001', 1, 1000, now() + interval '5 minutes' from t1;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a5000000-0000-0000-0000-000000000009","role":"authenticated","is_anonymous":true}';
create temp table t3 as select public.submit_order((select (j ->> 'session_id')::uuid from t1), 'a5000000-0000-0000-0000-00000000ee12') as j;
reset role;
select is((select j ->> 'status' from t3), 'sent', 'RN-04: a table opened by the waiter needs no first confirmation');

select * from finish();
rollback;
