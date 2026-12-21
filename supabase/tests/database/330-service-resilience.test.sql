begin;
select plan(10);

-- u1 dueño, u2 mesero (se desactiva), u3 mesero en turno, u4 comensal. Mesas 1 y 2; sesión f01 en la mesa 1.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('b3000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-b3@example.invalid', false),
  ('b3000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-b3@example.invalid', false),
  ('b3000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-b3@example.invalid', false),
  ('b3000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-b3@example.invalid', true);
insert into public.organizations(id, name) values ('b3000000-0000-0000-0000-000000000a01', 'Org b3');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode, order_mode) values
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000a01', 'Local b3', 'local-b3', 'RS3300', 'automatica', 'directo');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', 'b3000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('b3000000-0000-0000-0000-000000000c01', 'b3000000-0000-0000-0000-000000000b01', 'Dueña', '93300001', 'pin', 'b3000000-0000-0000-0000-000000000001'),
  ('b3000000-0000-0000-0000-000000000c02', 'b3000000-0000-0000-0000-000000000b01', 'Juan', '93300002', 'pin', 'b3000000-0000-0000-0000-000000000002'),
  ('b3000000-0000-0000-0000-000000000c03', 'b3000000-0000-0000-0000-000000000b01', 'Ana', '93300003', 'pin', 'b3000000-0000-0000-0000-000000000003');
insert into public.staff_roles(local_id, staff_id, role) values
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000c01', 'dueno'),
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000c02', 'mesero'),
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000c03', 'mesero');
insert into public.shifts(local_id, staff_id) values
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000c02'),
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000c03');
insert into public.push_subscriptions(local_id, staff_id, endpoint, p256dh, auth) values
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000c02', 'https://push.example.invalid/b3', 'k', 'a');
insert into public.tables(id, local_id, number) values
  ('b3000000-0000-0000-0000-000000000e01', 'b3000000-0000-0000-0000-000000000b01', 1),
  ('b3000000-0000-0000-0000-000000000e02', 'b3000000-0000-0000-0000-000000000b01', 2);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id, first_order_confirmed) values
  ('b3000000-0000-0000-0000-000000000f01', 'b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000e01', 'open', 'qr', 'b3000000-0000-0000-0000-000000000c02', true);
insert into public.session_devices(local_id, session_id, device_uid) values
  ('b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000f01', 'b3000000-0000-0000-0000-000000000004');
insert into public.categories(id, local_id, name, position, active) values
  ('b3000000-0000-0000-0000-000000001001', 'b3000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('b3000000-0000-0000-0000-00000000d001', 'b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000001001', 'Silpancho', true, 1, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('b3000000-0000-0000-0000-00000000d101', 'b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-00000000d001', 'Única', 4000, 1);
insert into public.cart_items(id, local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, allergens, reserved_until) values
  ('b3000000-0000-0000-0000-00000000c101', 'b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000f01', 'b3000000-0000-0000-0000-000000000004',
   'b3000000-0000-0000-0000-00000000d001', 'b3000000-0000-0000-0000-00000000d101', '{}', '{}', 1, 4000, '{}', now() + interval '5 minutes');
-- Un plato de la mesa abierta pedido hace tres días operativos (p. ej. el corte cambió en pleno servicio).
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, sent_at) values
  ('b3000000-0000-0000-0000-000000000d01', 'b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000f01', 'mesero', 'sent', 'b3000000-0000-0000-0000-000000000ee1', now() - interval '3 days');
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state, created_at) values
  ('b3000000-0000-0000-0000-000000000101', 'b3000000-0000-0000-0000-000000000b01', 'b3000000-0000-0000-0000-000000000f01', 'b3000000-0000-0000-0000-000000000d01',
   'b3000000-0000-0000-0000-00000000d001', 'Silpancho', 'Única', '{}', '[]', 4000, '{}', 'preparando', now() - interval '3 days');
-- La cocina marca el plato agotado con la reserva del comensal todavía vigente.
update public.dishes set available = false where id = 'b3000000-0000-0000-0000-00000000d001';
create temp table tok as select id, qr_token as qr from public.tables where local_id = 'b3000000-0000-0000-0000-000000000b01';
grant select on tok to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"b3000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.submit_order('b3000000-0000-0000-0000-000000000f01', 'b3000000-0000-0000-0000-000000000ee2')$$,
  'P0001', 'cart_expired', 'a dish marked sold out does not reach the kitchen even with a live reservation');
select is(public.refresh_cart('b3000000-0000-0000-0000-000000000f01') -> 'sold_out', '["b3000000-0000-0000-0000-00000000c101"]'::jsonb,
  'refresh_cart flags the sold-out item so the diner can remove it');

set local request.jwt.claims = '{"sub":"b3000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.kds_items('b3000000-0000-0000-0000-000000000b01')), 1,
  'the KDS keeps items of an open table from an earlier business day');

set local request.jwt.claims = '{"sub":"b3000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is(public.transfer_session('b3000000-0000-0000-0000-000000000f01', 'b3000000-0000-0000-0000-000000000e02') ->> 'changed', 'true',
  'the waiter moves table 1 to table 2');

set local request.jwt.claims = '{"sub":"b3000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
create temp table j as select public.join_table((select qr from tok where id = 'b3000000-0000-0000-0000-000000000e01')) as v;
select is((select (v ->> 'session_id') || ':' || (v ->> 'table_number') from j), 'b3000000-0000-0000-0000-000000000f01:2',
  'reloading with the old QR keeps the moved diner in their session, now at table 2');
reset role;
select is((select count(*)::int from public.table_sessions where table_id = 'b3000000-0000-0000-0000-000000000e01' and status = 'open'), 0,
  'the old table is not reopened');

set local role authenticated;
set local request.jwt.claims = '{"sub":"b3000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(public.staff_deactivate('b3000000-0000-0000-0000-000000000c02'), 'b3000000-0000-0000-0000-000000000002'::uuid, 'the owner deactivates Juan');
reset role;
select is((select assigned_staff_id from public.table_sessions where id = 'b3000000-0000-0000-0000-000000000f01'), 'b3000000-0000-0000-0000-000000000c03'::uuid,
  'his open tables go to the waiter on shift');
select is((select count(*)::int from public.shifts where staff_id = 'b3000000-0000-0000-0000-000000000c02' and ended_at is null), 0, 'his shift is closed');
select is((select count(*)::int from public.push_subscriptions where staff_id = 'b3000000-0000-0000-0000-000000000c02'), 0, 'his phone stops getting notifications');

select * from finish();
rollback;
