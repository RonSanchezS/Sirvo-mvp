begin;
select plan(39);

-- Local b01: u1 -> c01 mesero, u2 -> c02 encargado, u3 -> c03 dueño, u4 -> c04 cajero, u5 -> c05 cocina.
-- Local b02: u6 -> c11 mesero.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('a7000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a7@example.invalid', false),
  ('a7000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a7@example.invalid', false),
  ('a7000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-a7@example.invalid', false),
  ('a7000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-a7@example.invalid', false),
  ('a7000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-a7@example.invalid', false),
  ('a7000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-a7@example.invalid', false);
insert into public.organizations(id, name) values ('a7000000-0000-0000-0000-000000000a01', 'Org a7');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000a01', 'Local a7', 'local-a7', 'PY7000'),
  ('a7000000-0000-0000-0000-000000000b02', 'a7000000-0000-0000-0000-000000000a01', 'Local a7 otro', 'local-a7b', 'PY7001');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', 'a7000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('a7000000-0000-0000-0000-000000000c01', 'a7000000-0000-0000-0000-000000000b01', 'Mesero', '97000001', 'pin', 'a7000000-0000-0000-0000-000000000001'),
  ('a7000000-0000-0000-0000-000000000c02', 'a7000000-0000-0000-0000-000000000b01', 'Encargado', '97000002', 'pin', 'a7000000-0000-0000-0000-000000000002'),
  ('a7000000-0000-0000-0000-000000000c03', 'a7000000-0000-0000-0000-000000000b01', 'Dueño', '97000003', 'pin', 'a7000000-0000-0000-0000-000000000003'),
  ('a7000000-0000-0000-0000-000000000c04', 'a7000000-0000-0000-0000-000000000b01', 'Cajero', '97000004', 'pin', 'a7000000-0000-0000-0000-000000000004'),
  ('a7000000-0000-0000-0000-000000000c05', 'a7000000-0000-0000-0000-000000000b01', 'Cocina', '97000005', 'pin', 'a7000000-0000-0000-0000-000000000005'),
  ('a7000000-0000-0000-0000-000000000c11', 'a7000000-0000-0000-0000-000000000b02', 'Mesero otro', '97000011', 'pin', 'a7000000-0000-0000-0000-000000000006');
insert into public.staff_roles(local_id, staff_id, role) values
  ('a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000c01', 'mesero'),
  ('a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000c02', 'encargado'),
  ('a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000c03', 'dueno'),
  ('a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000c04', 'cajero'),
  ('a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000c05', 'cocina'),
  ('a7000000-0000-0000-0000-000000000b02', 'a7000000-0000-0000-0000-000000000c11', 'mesero');
insert into public.tables(id, local_id, number, active) values
  ('a7000000-0000-0000-0000-000000000e01', 'a7000000-0000-0000-0000-000000000b01', 1, true),
  ('a7000000-0000-0000-0000-000000000e02', 'a7000000-0000-0000-0000-000000000b01', 2, true),
  ('a7000000-0000-0000-0000-000000000e03', 'a7000000-0000-0000-0000-000000000b01', 3, true);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('a7000000-0000-0000-0000-000000000f01', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000e01', 'open', 'mesero', 'a7000000-0000-0000-0000-000000000c01'),
  ('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000e02', 'open', 'mesero', 'a7000000-0000-0000-0000-000000000c01'),
  ('a7000000-0000-0000-0000-000000000f03', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000e03', 'open', 'mesero', 'a7000000-0000-0000-0000-000000000c01');
insert into public.categories(id, local_id, name, position, active) values
  ('a7000000-0000-0000-0000-000000001001', 'a7000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('a7000000-0000-0000-0000-00000000d001', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);
insert into public.orders(id, local_id, session_id, device_uid, source, status, idempotency_key, sent_at) values
  ('a7000000-0000-0000-0000-000000000d01', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f01', null, 'mesero', 'sent', 'a7000000-0000-0000-0000-000000000ed1', now()),
  ('a7000000-0000-0000-0000-000000000d02', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f02', null, 'mesero', 'sent', 'a7000000-0000-0000-0000-000000000ed2', now()),
  ('a7000000-0000-0000-0000-000000000d03', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f03', null, 'mesero', 'sent', 'a7000000-0000-0000-0000-000000000ed3', now());
-- f01: 101 y 102 entregados, 104 anulado (saldo 5000). f02: 201 entregado, 202 anulado y un pago previo de 3000 (saldo -1500).
-- f03: 301 entregado, 302 anulado (saldo 1000).
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('a7000000-0000-0000-0000-000000000101', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f01', 'a7000000-0000-0000-0000-000000000d01', 'a7000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 3000, '{}', 'entregado'),
  ('a7000000-0000-0000-0000-000000000102', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f01', 'a7000000-0000-0000-0000-000000000d01', 'a7000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 2000, '{}', 'entregado'),
  ('a7000000-0000-0000-0000-000000000104', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f01', 'a7000000-0000-0000-0000-000000000d01', 'a7000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 700, '{}', 'anulado'),
  ('a7000000-0000-0000-0000-000000000201', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000d02', 'a7000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1500, '{}', 'entregado'),
  ('a7000000-0000-0000-0000-000000000202', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000d02', 'a7000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1500, '{}', 'anulado'),
  ('a7000000-0000-0000-0000-000000000301', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f03', 'a7000000-0000-0000-0000-000000000d03', 'a7000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'entregado'),
  ('a7000000-0000-0000-0000-000000000302', 'a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f03', 'a7000000-0000-0000-0000-000000000d03', 'a7000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 500, '{}', 'anulado');
insert into public.payments(local_id, session_id, kind, method, amount_cents, staff_id, idempotency_key) values
  ('a7000000-0000-0000-0000-000000000b01', 'a7000000-0000-0000-0000-000000000f02', 'payment', 'efectivo', 3000, 'a7000000-0000-0000-0000-000000000c01', 'a7000000-0000-0000-0000-000000000ee1');

-- Instalación (2).
select ok(has_function_privilege('authenticated', 'public.register_payment(uuid, text, bigint, text, uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.register_refund(uuid, uuid, text, bigint, text, uuid)', 'execute'),
  'authenticated can call the F5.5 RPCs');
select ok(not has_function_privilege('anon', 'public.register_payment(uuid, text, bigint, text, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.register_refund(uuid, uuid, text, bigint, text, uuid)', 'execute'),
  'anon cannot call the F5.5 RPCs');

-- QA-02 rechazos de register_payment (6).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 1000, null, 'a7000000-0000-0000-0000-00000000aa09')$$,
  'P0001', 'forbidden', 'RN-01: the kitchen cannot take payments');
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000006","role":"authenticated"}';
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 1000, null, 'a7000000-0000-0000-0000-00000000aa09')$$,
  'P0001', 'forbidden', 'a waiter of another local cannot take payments');
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 5001, null, 'a7000000-0000-0000-0000-00000000aa09')$$,
  'P0001', 'amount_exceeds_balance', 'RN-02: paying more than the balance fails');
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 0, null, 'a7000000-0000-0000-0000-00000000aa09')$$,
  'P0001', 'invalid_state', 'a zero amount is rejected');
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'tarjeta', 1000, null, 'a7000000-0000-0000-0000-00000000aa09')$$,
  'P0001', 'invalid_state', 'only efectivo or qr are accepted (no card)');
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-0000000009ff', 'efectivo', 1000, null, 'a7000000-0000-0000-0000-00000000aa09')$$,
  'P0001', 'not_found', 'an unknown session is not found');

-- QA-01/QA-02 pago parcial, clave repetida y referencia repetida (8).
select is((public.register_payment('a7000000-0000-0000-0000-000000000f01', 'qr', 2000, ' TX-1 ', 'a7000000-0000-0000-0000-00000000aa01')).amount_cents,
  2000::bigint, 'CA-01: the waiter registers a partial QR payment');
select is((public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 999, null, 'a7000000-0000-0000-0000-00000000aa01')).id,
  (select id from public.payments where idempotency_key = 'a7000000-0000-0000-0000-00000000aa01'),
  'RN-03: the same key returns the stored payment without error');
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f02', 'efectivo', 100, null, 'a7000000-0000-0000-0000-00000000aa01')$$,
  'P0001', 'invalid_state', 'a key already used by another session is rejected');
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'qr', 1000, 'TX-1', 'a7000000-0000-0000-0000-00000000aa02')$$,
  'P0001', 'duplicate_reference', 'RN-02: a repeated reference fails');
reset role;
select is((select string_agg(method || ':' || amount_cents || ':' || coalesce(reference, '-') || ':' || staff_id, ',')
  from public.payments where session_id = 'a7000000-0000-0000-0000-000000000f01'),
  'qr:2000:TX-1:a7000000-0000-0000-0000-000000000c01', 'CA-02: one payment is stored once, with the trimmed reference');
select is(private.session_balance('a7000000-0000-0000-0000-000000000f01'), 3000::bigint, 'CA-01: the balance drops to 3000');
select is((select status from public.table_sessions where id = 'a7000000-0000-0000-0000-000000000f01'), 'open',
  'D13: a session with balance stays open');
select is((select count(*)::int from public.audit_log where action = 'register_payment' and actor_staff_id = 'a7000000-0000-0000-0000-000000000c01'
  and after ->> 'session_id' = 'a7000000-0000-0000-0000-000000000f01'), 1, 'the payment is audited once');

-- QA-01 pago final y cierre automático (6).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000004","role":"authenticated"}';
select lives_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 3000, '  ', 'a7000000-0000-0000-0000-00000000aa03')$$,
  'RN-01: the cashier registers the final cash payment');
reset role;
select is((select status || ':' || (closed_at is not null)::text from public.table_sessions where id = 'a7000000-0000-0000-0000-000000000f01'),
  'closed:true', 'D13: paying the full balance closes the session');
select is((select reference from public.payments where idempotency_key = 'a7000000-0000-0000-0000-00000000aa03'), null,
  'a blank reference is stored as null');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000004","role":"authenticated"}';
select is((public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 3000, null, 'a7000000-0000-0000-0000-00000000aa03')).id,
  (select id from public.payments where idempotency_key = 'a7000000-0000-0000-0000-00000000aa03'),
  'RN-03: retrying the final payment after the close returns it');
select throws_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f01', 'efectivo', 1, null, 'a7000000-0000-0000-0000-00000000aa04')$$,
  'P0001', 'invalid_state', 'a closed session cannot take new payments');
reset role;
select is((select count(*)::int from public.payments where session_id = 'a7000000-0000-0000-0000-000000000f01'), 2,
  'CA-02: retries never add payments');

-- QA-03 rechazos de register_refund (8).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'efectivo', 500, 'x', 'a7000000-0000-0000-0000-00000000bb09')$$,
  'P0001', 'forbidden', 'RN-05: a waiter cannot refund');
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'efectivo', 500, 'x', 'a7000000-0000-0000-0000-00000000bb09')$$,
  'P0001', 'forbidden', 'RN-05: a cashier cannot refund');
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000201', 'efectivo', 500, 'x', 'a7000000-0000-0000-0000-00000000bb09')$$,
  'P0001', 'refund_not_allowed', 'CA-03: a refund without a voided item fails');
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000104', 'efectivo', 500, 'x', 'a7000000-0000-0000-0000-00000000bb09')$$,
  'P0001', 'refund_not_allowed', 'a voided item of another session is not accepted');
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'efectivo', 1501, 'x', 'a7000000-0000-0000-0000-00000000bb09')$$,
  'P0001', 'refund_not_allowed', 'D14: refunding more than the negative balance fails');
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'efectivo', 500, '  ', 'a7000000-0000-0000-0000-00000000bb09')$$,
  'P0001', 'refund_not_allowed', 'D14: a refund without a reason fails');
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f03', 'a7000000-0000-0000-0000-000000000302', 'efectivo', 500, 'x', 'a7000000-0000-0000-0000-00000000bb09')$$,
  'P0001', 'refund_not_allowed', 'D14: a session with a positive balance cannot refund');
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'efectivo', 500, 'x', 'a7000000-0000-0000-0000-000000000ee1')$$,
  'P0001', 'invalid_state', 'a payment key cannot be replayed as a refund');

-- QA-03 devolución parcial idempotente y devolución final (8).
select is((public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'efectivo', 500, ' Cobro de más ', 'a7000000-0000-0000-0000-00000000bb01')).amount_cents,
  500::bigint, 'CA-03: the encargado refunds part of a voided item');
select is((public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'qr', 1000, 'Otra', 'a7000000-0000-0000-0000-00000000bb01')).id,
  (select id from public.payments where idempotency_key = 'a7000000-0000-0000-0000-00000000bb01'),
  'D19: the same refund key returns the stored refund');
reset role;
select is((select string_agg(kind || ':' || method || ':' || amount_cents || ':' || order_item_id || ':' || reason || ':' || staff_id, ',')
  from public.payments where session_id = 'a7000000-0000-0000-0000-000000000f02' and kind = 'refund'),
  'refund:efectivo:500:a7000000-0000-0000-0000-000000000202:Cobro de más:a7000000-0000-0000-0000-000000000c02',
  'CA-03: the refund is stored once with its item and trimmed reason');
select is(private.session_balance('a7000000-0000-0000-0000-000000000f02') || ':' || (select status from public.table_sessions where id = 'a7000000-0000-0000-0000-000000000f02'),
  '-1000:open', 'the balance is still negative and the session stays open');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select lives_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'qr', 1000, 'Resto', 'a7000000-0000-0000-0000-00000000bb02')$$,
  'RN-05: the owner refunds the rest');
reset role;
select is((select status || ':' || (closed_at is not null)::text from public.table_sessions where id = 'a7000000-0000-0000-0000-000000000f02'),
  'closed:true', 'D13: a refund that leaves the balance at 0 closes the session');
select is((select count(*)::int from public.audit_log where action = 'register_refund'
  and after ->> 'session_id' = 'a7000000-0000-0000-0000-000000000f02' and reason in ('Cobro de más', 'Resto')), 2,
  'each refund is audited once with its reason');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.register_refund('a7000000-0000-0000-0000-000000000f02', 'a7000000-0000-0000-0000-000000000202', 'qr', 1, 'x', 'a7000000-0000-0000-0000-00000000bb03')$$,
  'P0001', 'invalid_state', 'a closed session cannot be refunded');

-- RN-01 el dueño también cobra (1).
select lives_ok($$select public.register_payment('a7000000-0000-0000-0000-000000000f03', 'qr', 1000, 'TX-3', 'a7000000-0000-0000-0000-00000000aa05')$$,
  'RN-01: the owner registers a payment');
reset role;

select * from finish();
rollback;
