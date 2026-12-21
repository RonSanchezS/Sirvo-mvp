begin;
select plan(9);

-- u1 mesero. Mesa 5: Silpancho (4000) y Pique (5000) confirmados, Sopa (3000) por confirmar y Jugo (1000) anulado.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('b4000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-b4@example.invalid', false);
insert into public.organizations(id, name) values ('b4000000-0000-0000-0000-000000000a01', 'Org b4');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000a01', 'Local b4', 'local-b4', 'PI3400');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', 'b4000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id, pin_must_change) values
  ('b4000000-0000-0000-0000-000000000c01', 'b4000000-0000-0000-0000-000000000b01', 'Mesero', '93400001', 'pin', 'b4000000-0000-0000-0000-000000000001', false);
insert into public.staff_roles(local_id, staff_id, role) values
  ('b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000c01', 'mesero');
insert into public.tables(id, local_id, number) values
  ('b4000000-0000-0000-0000-000000000e01', 'b4000000-0000-0000-0000-000000000b01', 5);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('b4000000-0000-0000-0000-000000000f01', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000e01', 'open', 'qr', 'b4000000-0000-0000-0000-000000000c01');
insert into public.categories(id, local_id, name, position, active) values
  ('b4000000-0000-0000-0000-000000001001', 'b4000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('b4000000-0000-0000-0000-00000000d001', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000001001', 'Plato', true, 1, true);
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, sent_at) values
  ('b4000000-0000-0000-0000-000000000d01', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000f01', 'mesero', 'sent', 'b4000000-0000-0000-0000-000000000ee1', now()),
  ('b4000000-0000-0000-0000-000000000d02', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000f01', 'qr', 'pending_confirmation', 'b4000000-0000-0000-0000-000000000ee2', null);
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('b4000000-0000-0000-0000-000000000101', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000f01', 'b4000000-0000-0000-0000-000000000d01', 'b4000000-0000-0000-0000-00000000d001', 'Silpancho', 'Única', '{}', '[]', 4000, '{}', 'entregado'),
  ('b4000000-0000-0000-0000-000000000102', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000f01', 'b4000000-0000-0000-0000-000000000d01', 'b4000000-0000-0000-0000-00000000d001', 'Pique', 'Única', '{}', '[]', 5000, '{}', 'entregado'),
  ('b4000000-0000-0000-0000-000000000103', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000f01', 'b4000000-0000-0000-0000-000000000d02', 'b4000000-0000-0000-0000-00000000d001', 'Sopa', 'Única', '{}', '[]', 3000, '{}', 'nuevo'),
  ('b4000000-0000-0000-0000-000000000104', 'b4000000-0000-0000-0000-000000000b01', 'b4000000-0000-0000-0000-000000000f01', 'b4000000-0000-0000-0000-000000000d01', 'b4000000-0000-0000-0000-00000000d001', 'Jugo', 'Única', '{}', '[]', 1000, '{}', 'anulado');

set local role authenticated;
set local request.jwt.claims = '{"sub":"b4000000-0000-0000-0000-000000000001","role":"authenticated"}';
create temp table ana as select public.register_item_payment('b4000000-0000-0000-0000-000000000f01', 'efectivo',
  array['b4000000-0000-0000-0000-000000000101']::uuid[], null, 'b4000000-0000-0000-0000-00000000aa01') as p;
select is((select (p).amount_cents from ana), 4000::bigint, 'Ana pays her Silpancho: the server sets the amount from the dish price');
select is((select (public.register_item_payment('b4000000-0000-0000-0000-000000000f01', 'efectivo',
  array['b4000000-0000-0000-0000-000000000101']::uuid[], null, 'b4000000-0000-0000-0000-00000000aa01')).id), (select (p).id from ana),
  'retrying with the same key returns the same payment');
select throws_ok($$select public.register_item_payment('b4000000-0000-0000-0000-000000000f01', 'efectivo',
  array['b4000000-0000-0000-0000-000000000101']::uuid[], null, 'b4000000-0000-0000-0000-00000000aa02')$$,
  'P0001', 'item_already_paid', 'the Silpancho cannot be charged again');
select throws_ok($$select public.register_item_payment('b4000000-0000-0000-0000-000000000f01', 'efectivo',
  array['b4000000-0000-0000-0000-000000000101', 'b4000000-0000-0000-0000-000000000102']::uuid[], null, 'b4000000-0000-0000-0000-00000000aa03')$$,
  'P0001', 'item_already_paid', 'nor as part of another payment');
select throws_ok($$select public.register_item_payment('b4000000-0000-0000-0000-000000000f01', 'efectivo',
  array['b4000000-0000-0000-0000-000000000103']::uuid[], null, 'b4000000-0000-0000-0000-00000000aa04')$$,
  'P0001', 'invalid_state', 'an item of an unconfirmed order is not charged');
select throws_ok($$select public.register_item_payment('b4000000-0000-0000-0000-000000000f01', 'efectivo',
  array['b4000000-0000-0000-0000-000000000104']::uuid[], null, 'b4000000-0000-0000-0000-00000000aa05')$$,
  'P0001', 'invalid_state', 'a voided item is not charged');
select is((select (public.register_item_payment('b4000000-0000-0000-0000-000000000f01', 'qr',
  array['b4000000-0000-0000-0000-000000000102']::uuid[], null, 'b4000000-0000-0000-0000-00000000aa06')).amount_cents), 5000::bigint,
  'Luis pays his Pique');
select is((select array_agg(order_item_id order by order_item_id) from public.payment_items),
  array['b4000000-0000-0000-0000-000000000101', 'b4000000-0000-0000-0000-000000000102']::uuid[], 'the waiter sees both dishes as paid');
reset role;
select ok(not has_function_privilege('anon', 'public.register_item_payment(uuid, text, uuid[], text, uuid)', 'execute'),
  'anon cannot charge by items');

select * from finish();
rollback;
