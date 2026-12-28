begin;
select plan(12);

-- u1 -> c01 mesero, u2 -> c02 encargado.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('37000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-370@example.invalid', false),
  ('37000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-370@example.invalid', false);
insert into public.organizations(id, name) values ('37000000-0000-0000-0000-000000000a01', 'Org 370');
insert into public.locals(id, org_id, name, slug, staff_code) values ('37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000a01', 'Local 370', 'local-370', 'PY3700');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '37000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('37000000-0000-0000-0000-000000000c01', '37000000-0000-0000-0000-000000000b01', 'Mesero', '93700001', 'pin', '37000000-0000-0000-0000-000000000001'),
  ('37000000-0000-0000-0000-000000000c02', '37000000-0000-0000-0000-000000000b01', 'Encargado', '93700002', 'pin', '37000000-0000-0000-0000-000000000002');
insert into public.staff_roles(local_id, staff_id, role) values ('37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000c01', 'mesero'), ('37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000c02', 'encargado');
insert into public.tables(id, local_id, number, active) values ('37000000-0000-0000-0000-000000000e01', '37000000-0000-0000-0000-000000000b01', 1, true), ('37000000-0000-0000-0000-000000000e02', '37000000-0000-0000-0000-000000000b01', 2, true), ('37000000-0000-0000-0000-000000000e03', '37000000-0000-0000-0000-000000000b01', 3, true);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('37000000-0000-0000-0000-000000000f01', '37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000e01', 'open', 'mesero', '37000000-0000-0000-0000-000000000c01'),
  ('37000000-0000-0000-0000-000000000f02', '37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000e02', 'open', 'mesero', '37000000-0000-0000-0000-000000000c01'),
  ('37000000-0000-0000-0000-000000000f03', '37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000e03', 'open', 'mesero', '37000000-0000-0000-0000-000000000c01');
insert into public.categories(id, local_id, name, position, active) values ('37000000-0000-0000-0000-000000000701', '37000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values ('37000000-0000-0000-0000-000000000801', '37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000701', 'Sopa', true, 1, true);
insert into public.orders(id, local_id, session_id, device_uid, source, status, idempotency_key, sent_at) values
  ('37000000-0000-0000-0000-000000000d01', '37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000f01', null, 'mesero', 'sent', '37000000-0000-0000-0000-000000000ed1', now()),
  ('37000000-0000-0000-0000-000000000d02', '37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000f02', null, 'mesero', 'sent', '37000000-0000-0000-0000-000000000ed2', now()),
  ('37000000-0000-0000-0000-000000000d03', '37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000f03', null, 'mesero', 'sent', '37000000-0000-0000-0000-000000000ed3', now());
-- f01: 101 entregado y 102 rechazado, todo pagado (saldo -1500). f02: 201 en cocina y pagado (saldo 0).
-- f03: 301 entregado y 302 en cocina, con un pago de 1000 (saldo 2000; 500 después de anular).
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state)
select x.id::uuid, '37000000-0000-0000-0000-000000000b01', x.s::uuid, x.o::uuid, '37000000-0000-0000-0000-000000000801', 'Sopa', 'Unica', '{}', '[]', x.price, '{}', x.state
from (values
  ('37000000-0000-0000-0000-000000000101', '37000000-0000-0000-0000-000000000f01', '37000000-0000-0000-0000-000000000d01', 2000, 'entregado'),
  ('37000000-0000-0000-0000-000000000102', '37000000-0000-0000-0000-000000000f01', '37000000-0000-0000-0000-000000000d01', 1500, 'rechazado'),
  ('37000000-0000-0000-0000-000000000201', '37000000-0000-0000-0000-000000000f02', '37000000-0000-0000-0000-000000000d02', 3000, 'preparando'),
  ('37000000-0000-0000-0000-000000000301', '37000000-0000-0000-0000-000000000f03', '37000000-0000-0000-0000-000000000d03', 1500, 'entregado'),
  ('37000000-0000-0000-0000-000000000302', '37000000-0000-0000-0000-000000000f03', '37000000-0000-0000-0000-000000000d03', 1500, 'nuevo')) x(id, s, o, price, state);
insert into public.payments(local_id, session_id, kind, method, amount_cents, staff_id, idempotency_key) values
  ('37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000f01', 'payment', 'efectivo', 3500, '37000000-0000-0000-0000-000000000c01', '37000000-0000-0000-0000-000000000ee1'),
  ('37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000f02', 'payment', 'efectivo', 3000, '37000000-0000-0000-0000-000000000c01', '37000000-0000-0000-0000-000000000ee2'),
  ('37000000-0000-0000-0000-000000000b01', '37000000-0000-0000-0000-000000000f03', 'payment', 'efectivo', 1000, '37000000-0000-0000-0000-000000000c01', '37000000-0000-0000-0000-000000000ee3');

-- Caso 04: devolución de un plato rechazado (4).
set local role authenticated;
set local request.jwt.claims = '{"sub":"37000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.register_refund('37000000-0000-0000-0000-000000000f01', '37000000-0000-0000-0000-000000000101', 'efectivo', 1500, 'x', '37000000-0000-0000-0000-000000000bb9')$$,
  'P0001', 'refund_not_allowed', 'a delivered item still cannot be refunded');
select throws_ok($$select public.register_refund('37000000-0000-0000-0000-000000000f01', '37000000-0000-0000-0000-000000000102', 'efectivo', 1501, 'x', '37000000-0000-0000-0000-000000000bb9')$$,
  'P0001', 'refund_not_allowed', 'the refund is still capped at the credit balance');
select lives_ok($$select public.register_refund('37000000-0000-0000-0000-000000000f01', '37000000-0000-0000-0000-000000000102', 'efectivo', 1500, 'Alérgeno', '37000000-0000-0000-0000-000000000bb1')$$,
  'an item rejected for an allergen can be refunded');
reset role;
select is((select status from public.table_sessions where id = '37000000-0000-0000-0000-000000000f01'), 'closed', 'the refund settles the table and closes it');

-- Caso 05: liberar con dinero a favor falla sin cambiar nada; con deuda sigue como antes (8).
set local role authenticated;
set local request.jwt.claims = '{"sub":"37000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.release_table('37000000-0000-0000-0000-000000000f02', 'Se fueron')$$, 'P0001', 'refund_pending', 'a paid item in the kitchen blocks the release');
reset role;
select is((select status from public.table_sessions where id = '37000000-0000-0000-0000-000000000f02'), 'open', 'the table stays open');
select is((select state from public.order_items where id = '37000000-0000-0000-0000-000000000201'), 'preparando', 'the item stays in the kitchen');
select is((select count(*)::int from public.audit_log where entity_id in ('37000000-0000-0000-0000-000000000f02', '37000000-0000-0000-0000-000000000201')), 0, 'the failed release leaves no audit rows');
set local role authenticated;
set local request.jwt.claims = '{"sub":"37000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(public.release_table('37000000-0000-0000-0000-000000000f03', 'Se fueron') ->> 'balance_cents', '2000', 'a table with debt is released and returns the balance before voiding');
reset role;
select is((select status from public.table_sessions where id = '37000000-0000-0000-0000-000000000f03'), 'closed', 'the table with debt is closed');
select is((select state from public.order_items where id = '37000000-0000-0000-0000-000000000302'), 'anulado', 'its kitchen item is voided');
select is((select after ->> 'pending_balance_cents' from public.audit_log where action = 'release_table' and entity_id = '37000000-0000-0000-0000-000000000f03'), '2000',
  'the audited balance is the one before voiding');

select * from finish();
rollback;
