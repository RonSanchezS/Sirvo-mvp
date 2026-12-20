begin;
select plan(40);

-- Local b01: u1 -> c01 mesero, u2 -> c02 encargado, u4 -> c04 cajero, u5 -> c05 cocina.
-- Local b02: u6 -> c11 mesero. u9 es el comensal anónimo de la sesión f01.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('a6000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a6@example.invalid', false),
  ('a6000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a6@example.invalid', false),
  ('a6000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-a6@example.invalid', false),
  ('a6000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-a6@example.invalid', false),
  ('a6000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-a6@example.invalid', false),
  ('a6000000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'u9-a6@example.invalid', true);
insert into public.organizations(id, name) values ('a6000000-0000-0000-0000-000000000a01', 'Org a6');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000a01', 'Local a6', 'local-a6', 'DT6000'),
  ('a6000000-0000-0000-0000-000000000b02', 'a6000000-0000-0000-0000-000000000a01', 'Local a6 otro', 'local-a6b', 'DT6001');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', 'a6000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('a6000000-0000-0000-0000-000000000c01', 'a6000000-0000-0000-0000-000000000b01', 'Mesero', '96000001', 'pin', 'a6000000-0000-0000-0000-000000000001'),
  ('a6000000-0000-0000-0000-000000000c02', 'a6000000-0000-0000-0000-000000000b01', 'Encargado', '96000002', 'pin', 'a6000000-0000-0000-0000-000000000002'),
  ('a6000000-0000-0000-0000-000000000c04', 'a6000000-0000-0000-0000-000000000b01', 'Cajero', '96000004', 'pin', 'a6000000-0000-0000-0000-000000000004'),
  ('a6000000-0000-0000-0000-000000000c05', 'a6000000-0000-0000-0000-000000000b01', 'Cocina', '96000005', 'pin', 'a6000000-0000-0000-0000-000000000005'),
  ('a6000000-0000-0000-0000-000000000c11', 'a6000000-0000-0000-0000-000000000b02', 'Mesero otro', '96000011', 'pin', 'a6000000-0000-0000-0000-000000000006');
insert into public.staff_roles(local_id, staff_id, role) values
  ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000c01', 'mesero'),
  ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000c02', 'encargado'),
  ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000c04', 'cajero'),
  ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000c05', 'cocina'),
  ('a6000000-0000-0000-0000-000000000b02', 'a6000000-0000-0000-0000-000000000c11', 'mesero');
insert into public.tables(id, local_id, number, active) values
  ('a6000000-0000-0000-0000-000000000e01', 'a6000000-0000-0000-0000-000000000b01', 1, true),
  ('a6000000-0000-0000-0000-000000000e02', 'a6000000-0000-0000-0000-000000000b01', 2, true),
  ('a6000000-0000-0000-0000-000000000e03', 'a6000000-0000-0000-0000-000000000b01', 3, true),
  ('a6000000-0000-0000-0000-000000000e04', 'a6000000-0000-0000-0000-000000000b01', 4, true),
  ('a6000000-0000-0000-0000-000000000e06', 'a6000000-0000-0000-0000-000000000b01', 6, false),
  ('a6000000-0000-0000-0000-000000000e11', 'a6000000-0000-0000-0000-000000000b02', 1, true);
-- f01 mesa 1 con el comensal u9; f02 mesa 2 ya pagada; f03 mesa 3 ocupada; la mesa 4 está libre.
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000e01', 'open', 'qr', 'a6000000-0000-0000-0000-000000000c01'),
  ('a6000000-0000-0000-0000-000000000f02', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000e02', 'open', 'qr', 'a6000000-0000-0000-0000-000000000c01'),
  ('a6000000-0000-0000-0000-000000000f03', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000e03', 'open', 'qr', 'a6000000-0000-0000-0000-000000000c01');
insert into public.session_devices(local_id, session_id, device_uid) values
  ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000009');
insert into public.categories(id, local_id, name, position, active) values
  ('a6000000-0000-0000-0000-000000001001', 'a6000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('a6000000-0000-0000-0000-00000000d001', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);
insert into public.orders(id, local_id, session_id, device_uid, source, status, idempotency_key, sent_at) values
  ('a6000000-0000-0000-0000-000000000d01', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000009', 'qr', 'sent', 'a6000000-0000-0000-0000-000000000ee1', now()),
  ('a6000000-0000-0000-0000-000000000d02', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f02', null, 'mesero', 'sent', 'a6000000-0000-0000-0000-000000000ee2', now());
-- f01: 101 listo, 102 nuevo, 103 entregado (saldo 3000). f02: 201 listo, pagado (saldo 0).
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state, ready_at) values
  ('a6000000-0000-0000-0000-000000000101', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000d01', 'a6000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'listo', now()),
  ('a6000000-0000-0000-0000-000000000102', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000d01', 'a6000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'nuevo', null),
  ('a6000000-0000-0000-0000-000000000103', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000d01', 'a6000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'entregado', now()),
  ('a6000000-0000-0000-0000-000000000201', 'a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f02', 'a6000000-0000-0000-0000-000000000d02', 'a6000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'listo', now());
insert into public.payments(local_id, session_id, kind, method, amount_cents, staff_id, idempotency_key) values
  ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000f02', 'payment', 'efectivo', 1000, 'a6000000-0000-0000-0000-000000000c01', 'a6000000-0000-0000-0000-000000000ee3');

-- Instalación (2).
select ok(has_function_privilege('authenticated', 'public.deliver_item(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.transfer_session(uuid, uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.release_table(uuid, text)', 'execute'), 'authenticated can call the F5.4 RPCs');
select ok(not has_function_privilege('anon', 'public.deliver_item(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.transfer_session(uuid, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.release_table(uuid, text)', 'execute'), 'anon cannot call the F5.4 RPCs');

-- QA-01 deliver_item (10).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.deliver_item('a6000000-0000-0000-0000-000000000101')$$, 'P0001', 'forbidden', 'the kitchen cannot deliver');
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.deliver_item('a6000000-0000-0000-0000-000000000101')$$, 'P0001', 'forbidden', 'a cashier cannot deliver');
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000006","role":"authenticated"}';
select throws_ok($$select public.deliver_item('a6000000-0000-0000-0000-000000000101')$$, 'P0001', 'forbidden', 'a waiter of another local cannot deliver');
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.deliver_item('a6000000-0000-0000-0000-000000000102')$$, 'P0001', 'invalid_state', 'RN-01: a new item cannot be delivered');
select throws_ok($$select public.deliver_item('a6000000-0000-0000-0000-0000000009ff')$$, 'P0001', 'not_found', 'an unknown item is not found');
select lives_ok($$select public.deliver_item('a6000000-0000-0000-0000-000000000101')$$, 'CA-01: the waiter delivers a ready item');
select lives_ok($$select public.deliver_item('a6000000-0000-0000-0000-000000000101')$$, 'delivering twice is a no-op');
select public.deliver_item('a6000000-0000-0000-0000-000000000201');
reset role;
select is((select state || ':' || previous_state || ':' || (delivered_at is not null)::text from public.order_items where id = 'a6000000-0000-0000-0000-000000000101'),
  'entregado:listo:true', 'CA-01: the item is delivered with its time');
select is((select status from public.table_sessions where id = 'a6000000-0000-0000-0000-000000000f01'), 'open',
  'D13: a session with pending items and balance stays open');
select is((select status || ':' || (closed_at is not null)::text from public.table_sessions where id = 'a6000000-0000-0000-0000-000000000f02'), 'closed:true',
  'D13: delivering the last item of a paid session closes it');

-- QA-02 transfer_session (15).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.transfer_session('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000e04')$$,
  'P0001', 'forbidden', 'the kitchen cannot transfer');
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.transfer_session('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000e03')$$,
  'P0001', 'table_not_free', 'RN-02: an occupied destination fails with table_not_free');
select throws_ok($$select public.transfer_session('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000e11')$$,
  'P0001', 'not_found', 'a table of another local is not a destination');
select throws_ok($$select public.transfer_session('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000e06')$$,
  'P0001', 'not_found', 'an inactive table is not a destination');
select throws_ok($$select public.transfer_session('a6000000-0000-0000-0000-000000000f02', 'a6000000-0000-0000-0000-000000000e04')$$,
  'P0001', 'invalid_state', 'a closed session cannot be transferred');
reset role;
select is((select string_agg(table_id::text, ',' order by id) from public.table_sessions where id in
  ('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000f03')),
  'a6000000-0000-0000-0000-000000000e01,a6000000-0000-0000-0000-000000000e03', 'CA-02: a failed transfer changes nothing');
select is((select count(*)::int from public.audit_log where action = 'transfer_session'
  and local_id in ('a6000000-0000-0000-0000-000000000b01', 'a6000000-0000-0000-0000-000000000b02')),
  0, 'a failed transfer is not audited');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(public.transfer_session('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000e04'),
  '{"session_id":"a6000000-0000-0000-0000-000000000f01","table_id":"a6000000-0000-0000-0000-000000000e04","changed":true}'::jsonb,
  'CA-02: the waiter transfers the session to a free table');
select is(public.transfer_session('a6000000-0000-0000-0000-000000000f01', 'a6000000-0000-0000-0000-000000000e04') ->> 'changed', 'false',
  'repeating the transfer is a no-op');
reset role;
select is((select table_id::text || ':' || status from public.table_sessions where id = 'a6000000-0000-0000-0000-000000000f01'),
  'a6000000-0000-0000-0000-000000000e04:open', 'D12: the same session now points to table 4');
select is((select (select count(*) from public.table_sessions where local_id = 'a6000000-0000-0000-0000-000000000b01')::text || ':'
  || (select count(*) from public.order_items where session_id = 'a6000000-0000-0000-0000-000000000f01')::text || ':'
  || (select count(*) from public.session_devices where session_id = 'a6000000-0000-0000-0000-000000000f01')::text),
  '3:3:1', 'RN-02: no session, item or device is copied');
select is((select count(*)::int from public.audit_log where action = 'transfer_session' and entity_id = 'a6000000-0000-0000-0000-000000000f01'
  and actor_staff_id = 'a6000000-0000-0000-0000-000000000c01'
  and before ->> 'table_id' = 'a6000000-0000-0000-0000-000000000e01' and after ->> 'table_id' = 'a6000000-0000-0000-0000-000000000e04'), 1,
  'the transfer is audited once with origin and destination');

-- El comensal sigue viendo su sesión, sus ítems y su saldo bajo RLS.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000009","role":"authenticated","is_anonymous":true}';
select is((select table_id from public.table_sessions where id = 'a6000000-0000-0000-0000-000000000f01'),
  'a6000000-0000-0000-0000-000000000e04'::uuid, 'CA-02: the diner still reads the transferred session');
select is((select count(*)::int from public.order_items where session_id = 'a6000000-0000-0000-0000-000000000f01'), 3,
  'CA-02: the diner still reads the items of the session');
select is((select balance_cents from public.session_balance_v where session_id = 'a6000000-0000-0000-0000-000000000f01'), 3000::bigint,
  'RN-02: the balance follows the session');
reset role;

-- QA-03 release_table (10).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.release_table('a6000000-0000-0000-0000-000000000f01', 'x')$$, 'P0001', 'forbidden', 'the kitchen cannot release');
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.release_table('a6000000-0000-0000-0000-000000000f01', 'x')$$, 'P0001', 'forbidden', 'D24: a cashier cannot release');
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.release_table('a6000000-0000-0000-0000-000000000f01')$$, 'P0001', 'reason_required', 'RN-03: releasing without a reason fails');
select throws_ok($$select public.release_table('a6000000-0000-0000-0000-000000000f01', '   ')$$, 'P0001', 'reason_required', 'RN-03: a blank reason fails');
select is(public.release_table('a6000000-0000-0000-0000-000000000f01', ' Se fueron sin pagar ') ->> 'balance_cents', '3000',
  'CA-03: the waiter releases the table and gets the pending balance');
select is(public.release_table('a6000000-0000-0000-0000-000000000f01', 'Otra vez') ->> 'changed', 'false', 'releasing twice is a no-op');
set local request.jwt.claims = '{"sub":"a6000000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$select public.release_table('a6000000-0000-0000-0000-000000000f03', 'Mesa vacía')$$, 'D24: the encargado can release');
reset role;
select is((select status || ':' || (closed_at is not null)::text from public.table_sessions where id = 'a6000000-0000-0000-0000-000000000f01'),
  'closed:true', 'CA-03: the released session is closed');
select is((select count(*)::int from public.audit_log where action = 'release_table' and entity_id = 'a6000000-0000-0000-0000-000000000f01'
  and actor_staff_id = 'a6000000-0000-0000-0000-000000000c01' and reason = 'Se fueron sin pagar'
  and before ->> 'status' = 'open' and after ->> 'status' = 'closed' and after ->> 'pending_balance_cents' = '3000'), 1,
  'RN-03: the release is audited once with its reason and pending balance');
select is((select count(*)::int from public.table_sessions where local_id = 'a6000000-0000-0000-0000-000000000b01' and status = 'open'), 0,
  'the released tables are free');
select is((select state || ':' || previous_state || ':' || void_reason || ':' || (voided_by = 'a6000000-0000-0000-0000-000000000c01')::text
  from public.order_items where id = 'a6000000-0000-0000-0000-000000000102'),
  'anulado:nuevo:Mesa liberada: Se fueron sin pagar:true', 'releasing voids the items still in the kitchen');
select is((select state from public.order_items where id = 'a6000000-0000-0000-0000-000000000103'), 'entregado',
  'releasing keeps delivered items');
select is((select count(*)::int from public.audit_log where action = 'void_item'
  and entity_id = 'a6000000-0000-0000-0000-000000000102' and reason = 'Mesa liberada: Se fueron sin pagar'), 1,
  'each voided item is audited');

select * from finish();
rollback;
