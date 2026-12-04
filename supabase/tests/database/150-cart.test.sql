begin;
select plan(30);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('60000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-60@example.invalid', true),
  ('60000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-60@example.invalid', true),
  ('60000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-60@example.invalid', true),
  ('60000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-60@example.invalid', true);
insert into public.organizations(id, name) values ('60000000-0000-0000-0000-000000000a01', 'Org 60');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode) values
  ('60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-000000000a01', 'Local 60', 'local-60', 'AB6060', 'automatica'),
  ('60000000-0000-0000-0000-000000000b02', '60000000-0000-0000-0000-000000000a01', 'Local 60 pausado', 'local-60p', 'AB6061', 'automatica');
-- La organizacion paga; el local 2 tiene su propia suscripcion pausada (tiene prioridad): no toma pedidos.
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '60000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'local', '60000000-0000-0000-0000-000000000b02', id, 'mensual', 'paused' from public.plans where key = 'entrada';
insert into public.tables(id, local_id, number) values
  ('60000000-0000-0000-0000-000000000e01', '60000000-0000-0000-0000-000000000b01', 1),
  ('60000000-0000-0000-0000-000000000e02', '60000000-0000-0000-0000-000000000b02', 1);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, closed_at) values
  ('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-000000000e01', 'open', 'qr', null),
  ('60000000-0000-0000-0000-000000000f02', '60000000-0000-0000-0000-000000000b02', '60000000-0000-0000-0000-000000000e02', 'open', 'qr', null);
-- u1 y u2 estan en la sesion 1; u4 en la del local pausado; u3 no tiene sesion.
insert into public.session_devices(local_id, session_id, device_uid) values
  ('60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-000000000001'), ('60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-000000000002'), ('60000000-0000-0000-0000-000000000b02', '60000000-0000-0000-0000-000000000f02', '60000000-0000-0000-0000-000000000004');
insert into public.categories(id, local_id, name, position, active) values
  ('60000000-0000-0000-0000-000000001001', '60000000-0000-0000-0000-000000000b01', 'Platos', 1, true),
  ('60000000-0000-0000-0000-000000001002', '60000000-0000-0000-0000-000000000b02', 'Otros', 1, true);
-- A cupo 1; B sin cupo (con extra e ingrediente); C cupo 5; D en el local pausado.
insert into public.dishes(id, local_id, category_id, name, available, daily_quota, position, active) values
  ('60000000-0000-0000-0000-00000000a001', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-000000001001', 'A', true, 1, 1, true),
  ('60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-000000001001', 'B', true, null, 2, true),
  ('60000000-0000-0000-0000-00000000a003', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-000000001001', 'C', true, 5, 3, true),
  ('60000000-0000-0000-0000-00000000a004', '60000000-0000-0000-0000-000000000b02', '60000000-0000-0000-0000-000000001002', 'D', true, null, 1, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('60000000-0000-0000-0000-00000000b001', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-00000000a001', 'Unica', 1000, 1),
  ('60000000-0000-0000-0000-00000000b002', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-00000000a002', 'Unica', 1000, 1),
  ('60000000-0000-0000-0000-00000000b003', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-00000000a003', 'Unica', 800, 1),
  ('60000000-0000-0000-0000-00000000b004', '60000000-0000-0000-0000-000000000b02', '60000000-0000-0000-0000-00000000a004', 'Unica', 700, 1);
insert into public.dish_extras(id, local_id, dish_id, name, price_cents) values ('60000000-0000-0000-0000-00000000d001', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-00000000a002', 'Queso', 200);
insert into public.dish_ingredients(id, local_id, dish_id, name) values ('60000000-0000-0000-0000-00000000d002', '60000000-0000-0000-0000-000000000b01', '60000000-0000-0000-0000-00000000a002', 'Cebolla');

set local role authenticated;
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-00000000b002', array['60000000-0000-0000-0000-00000000d002']::uuid[], array['60000000-0000-0000-0000-00000000d001']::uuid[], 2, null, '{}'::text[], null);
select is((select unit_price_cents from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a002'), 1200::bigint, 'CA-01: the price is frozen as portion plus extras');
select ok((select reserved_until = now() + interval '10 minutes' from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a002'), 'CA-01: the line is reserved for 10 minutes');
select lives_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a001', '60000000-0000-0000-0000-00000000b001', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'a device of the session reserves the last unit of a quota of 1');
reset role;
update public.cart_items set reserved_until = now() + interval '1 minute' where device_uid = '60000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select lives_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a003', '60000000-0000-0000-0000-00000000b003', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'a third line can be added');
select is((select count(*)::int from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and reserved_until = now() + interval '10 minutes'), 3, 'RN-03: every change extends all the live items of the device');
select lives_ok($$select public.update_cart_item((select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a002'), 3)$$, 'the quantity of a line can be updated');
select is((select (unit_price_cents::text || '/' || qty::text) from public.cart_items where id = (select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a002')), '1200/3', 'the update keeps the frozen price');
select lives_ok($$select public.remove_cart_item((select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a003'))$$, 'a line can be removed');
select is((select count(*)::int from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001'), 2, 'the removed line is gone');
select lives_ok($$select public.update_cart_item((select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a001'), 1)$$, 'RN-02: own reservations do not count against the device itself');
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a001', '60000000-0000-0000-0000-00000000b001', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'P0001', 'insufficient_availability', 'own reserved units plus the new quantity cannot exceed the quota');
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a001', '60000000-0000-0000-0000-00000000b001', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'P0001', 'insufficient_availability', 'CA-02: with quota 1 the second device gets insufficient_availability');
select throws_ok($$select public.update_cart_item((select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a002'), 1)$$, 'P0001', 'not_found', 'a device cannot update the cart of another device');
select throws_ok($$select public.remove_cart_item((select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a002'))$$, 'P0001', 'not_found', 'a device cannot remove the line of another device');
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-00000000b002', '{}'::uuid[], '{}'::uuid[], 21, null, '{}'::text[], null)$$, 'P0001', 'invalid_state', 'a quantity above 20 is rejected');
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-00000000b003', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'P0001', 'invalid_state', 'a portion of another dish is rejected');
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-00000000b002', '{}'::uuid[], '{}'::uuid[], 1, null, '{no_existe}'::text[], null)$$, 'P0001', 'invalid_state', 'an unknown allergen is rejected');
reset role;
update public.cart_items set reserved_until = now() - interval '1 second' where id = (select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a001');
set local role authenticated;
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select lives_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a001', '60000000-0000-0000-0000-00000000b001', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'CA-02: once the first reservation expires the second device can reserve');
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.update_cart_item((select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a001'), 1)$$, 'P0001', 'cart_expired', 'an expired line is not extended silently');
create temp table rf as select public.refresh_cart('60000000-0000-0000-0000-000000000f01') as j;
select is((select jsonb_array_length(j -> 'sold_out') from rf), 1, 'CA-03: refresh_cart reports the sold-out line');
select ok((select (j -> 'sold_out' ->> 0)::uuid = (select id from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a001') from rf), 'the reported line is the one taken by the other device');
select is((select count(*)::int from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and reserved_until > now()), 1, 'the live line was extended and the sold-out one stays expired');
reset role;
update public.dish_portions set price_cents = 5000 where id = '60000000-0000-0000-0000-00000000b002';
delete from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000002';
update public.cart_items set reserved_until = now() - interval '1 second' where device_uid = '60000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table rf2 as select public.refresh_cart('60000000-0000-0000-0000-000000000f01') as j;
select is((select jsonb_array_length(j -> 'sold_out') from rf2), 0, 'with stock again nothing is reported as sold out');
select is((select count(*)::int from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and reserved_until > now()), 2, 'CA-03: the available expired lines are reserved again');
select is((select unit_price_cents from public.cart_items where device_uid = '60000000-0000-0000-0000-000000000001' and dish_id = '60000000-0000-0000-0000-00000000a002'), 1200::bigint, 'RN-04: the frozen price survives refresh_cart and a catalog price change');
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-00000000b002', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'P0001', 'forbidden', 'a device outside the session cannot add to the cart');
select throws_ok($$select public.refresh_cart('60000000-0000-0000-0000-000000000f01')$$, 'P0001', 'forbidden', 'a device outside the session cannot refresh the cart');
set local request.jwt.claims = '{"sub":"60000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f02', '60000000-0000-0000-0000-00000000a004', '60000000-0000-0000-0000-00000000b004', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'P0001', 'read_only', 'RN-01: a local that cannot take orders rejects the cart');
set local request.jwt.claims = '{}';
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-00000000b002', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local role anon;
select throws_ok($$select public.add_to_cart('60000000-0000-0000-0000-000000000f01', '60000000-0000-0000-0000-00000000a002', '60000000-0000-0000-0000-00000000b002', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, '42501', null, 'the anon role cannot execute add_to_cart');
select * from finish();
rollback;
