begin;
select plan(22);

-- Comensal: solo se envía lo que se ve, la copia del carrito y seguir pidiendo tras un traslado.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('38000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'enc38@example.invalid', false),
  ('38000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'comensal38@example.invalid', true),
  ('38000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'ajeno38@example.invalid', true);
insert into public.organizations(id, name) values ('38000000-0000-0000-0000-000000000a01', 'Org 38');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('38000000-0000-0000-0000-000000000b01', '38000000-0000-0000-0000-000000000a01', 'Local 38', 'local-38', 'AB3838');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '38000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind) values
  ('38000000-0000-0000-0000-000000000c01', '38000000-0000-0000-0000-000000000b01', 'Enc', '70003801', '38000000-0000-0000-0000-000000000001', 'pin');
insert into public.staff_roles(local_id, staff_id, role) values
  ('38000000-0000-0000-0000-000000000b01', '38000000-0000-0000-0000-000000000c01', 'encargado');
insert into public.tables(id, local_id, number) values
  ('38000000-0000-0000-0000-000000000e05', '38000000-0000-0000-0000-000000000b01', 5),
  ('38000000-0000-0000-0000-000000000e08', '38000000-0000-0000-0000-000000000b01', 8),
  ('38000000-0000-0000-0000-000000000e09', '38000000-0000-0000-0000-000000000b01', 9);
insert into public.categories(id, local_id, name, position, active) values
  ('38000000-0000-0000-0000-000000001001', '38000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('38000000-0000-0000-0000-00000000a001', '38000000-0000-0000-0000-000000000b01', '38000000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('38000000-0000-0000-0000-00000000b001', '38000000-0000-0000-0000-000000000b01', '38000000-0000-0000-0000-00000000a001', 'Unica', 1000, 1);
insert into public.dish_extras(id, local_id, dish_id, name, price_cents) values
  ('38000000-0000-0000-0000-00000000d001', '38000000-0000-0000-0000-000000000b01', '38000000-0000-0000-0000-00000000a001', 'Queso', 200);
insert into public.dish_ingredients(id, local_id, dish_id, name) values
  ('38000000-0000-0000-0000-00000000d002', '38000000-0000-0000-0000-000000000b01', '38000000-0000-0000-0000-00000000a001', 'Cebolla');
create temp table t as select (select qr_token from public.tables where id = '38000000-0000-0000-0000-000000000e05') as qr5,
  null::uuid as s1, null::uuid as s2, null::uuid as item, null::jsonb as seen, null::jsonb as sent, null::jsonb as j;
grant select, update on t to authenticated;

select ok(has_function_privilege('authenticated', 'public.submit_order(uuid, uuid, jsonb)', 'execute')
  and has_function_privilege('authenticated', 'public.join_table(text, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.submit_order(uuid, uuid, jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.join_table(text, uuid)', 'execute'), 'only signed-in devices can call the new signatures');

-- 1. Solo se envía lo que se ve en pantalla.
set local role authenticated;
set local request.jwt.claims = '{"sub":"38000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
update t set j = public.join_table(qr5);
update t set s1 = (j ->> 'session_id')::uuid;
select is((select j ->> 'table_id' from t), '38000000-0000-0000-0000-000000000e05', 'join_table returns the table id');
update t set item = (public.add_to_cart(s1, '38000000-0000-0000-0000-00000000a001', '38000000-0000-0000-0000-00000000b001',
  array['38000000-0000-0000-0000-00000000d002']::uuid[], array['38000000-0000-0000-0000-00000000d001']::uuid[], 1, null, '{}'::text[], null) ->> 'id')::uuid;
update t set seen = jsonb_build_array(jsonb_build_object('id', item, 'qty', 1, 'unit_price_cents', 1200));
select lives_ok($$select public.update_cart_item((select item from t), 2)$$, 'another tab changes the quantity');
select throws_ok($$select public.submit_order((select s1 from t), '38000000-0000-0000-0000-000000000f01', (select seen from t))$$,
  'P0001', 'cart_changed', 'a stale quantity is not sent');
select throws_ok($$select public.submit_order((select s1 from t), '38000000-0000-0000-0000-000000000f01', (select jsonb_build_array(jsonb_build_object('id', item, 'qty', 2, 'unit_price_cents', 1000)) from t))$$,
  'P0001', 'cart_changed', 'a stale price is not sent');
select throws_ok($$select public.submit_order((select s1 from t), '38000000-0000-0000-0000-000000000f01', '[]')$$,
  'P0001', 'cart_changed', 'a line missing on screen is not sent');
select throws_ok($$select public.submit_order((select s1 from t), '38000000-0000-0000-0000-000000000f01', '{"qty": "x"}')$$,
  'P0001', 'cart_changed', 'a malformed list is a business error');
update t set seen = jsonb_build_array(jsonb_build_object('id', item, 'qty', 2, 'unit_price_cents', 1200));
select throws_ok($$select public.submit_order((select s1 from t), '38000000-0000-0000-0000-000000000f01', (select seen || seen from t))$$,
  'P0001', 'cart_changed', 'an extra line on screen is not sent');

-- 2. El catálogo cambia después de reservar: el carrito y el pedido conservan las instrucciones.
reset role;
delete from public.dish_extras where id = '38000000-0000-0000-0000-00000000d001';
delete from public.dish_ingredients where id = '38000000-0000-0000-0000-00000000d002';
select is((select qty || ' ' || removed_ingredients::text || ' ' || extras::text from public.cart_items where id = (select item from t)),
  '2 {Cebolla} [{"name": "Queso", "price_cents": 200}]', 'the cart is intact and keeps its own copy');
set local role authenticated;
select lives_ok($$update t set sent = public.submit_order(s1, '38000000-0000-0000-0000-000000000f01', seen)$$, 'the cart shown on screen is sent');
select is((select public.submit_order(s1, '38000000-0000-0000-0000-000000000f01', '[]') from t), (select sent from t),
  'an accepted key returns the saved order whatever the list says');
reset role;
select is((select count(*)::int from public.order_items where order_id = (select (sent ->> 'order_id')::uuid from t)
  and removed_ingredients = '{Cebolla}' and extras = '[{"name": "Queso", "price_cents": 200}]'::jsonb and unit_price_cents = 1200),
  2, 'the kitchen gets the deleted ingredient and extra');
set local role authenticated;
select lives_ok($$select public.add_to_cart((select s1 from t), '38000000-0000-0000-0000-00000000a001', '38000000-0000-0000-0000-00000000b001', '{}'::uuid[], '{}'::uuid[], 1, null, '{}'::text[], null)$$, 'a plain dish is added');
select lives_ok($$select public.submit_order((select s1 from t), '38000000-0000-0000-0000-000000000f02')$$, 'an old app without the list still sends');

-- 3. La mesa pasa de la 5 a la 8, se cierra y el comensal sigue pidiendo.
set local request.jwt.claims = '{"sub":"38000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.transfer_session((select s1 from t), '38000000-0000-0000-0000-000000000e08')$$, 'the party moves to table 8');
reset role;
update public.table_sessions set status = 'closed', closed_at = now() where id = (select s1 from t);
set local role authenticated;
set local request.jwt.claims = '{"sub":"38000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
update t set j = public.join_table(qr5, s1);
update t set s2 = (j ->> 'session_id')::uuid;
select ok((select s2 <> s1 and j ->> 'table_id' = '38000000-0000-0000-0000-000000000e08' and (j ->> 'table_number')::int = 8 from t),
  'to keep ordering opens a new session at the last table');
select is((select public.join_table(qr5, s1) ->> 'session_id' from t), (select s2::text from t), 'a reload stays in it');
set local request.jwt.claims = '{"sub":"38000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.transfer_session((select s2 from t), '38000000-0000-0000-0000-000000000e09')$$, 'the new session moves to table 9');
set local request.jwt.claims = '{"sub":"38000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select is((select (j2 ->> 'session_id') || ' ' || (j2 ->> 'table_number') from (select public.join_table(qr5, s1) as j2 from t) x),
  (select s2 || ' 9' from t), 'and the reload follows it');

-- 4. Lo que no cumple se ignora sin error: manda el QR.
set local request.jwt.claims = '{"sub":"38000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
select is((select (public.join_table(qr5, s1) ->> 'table_number')::int from t), 5, 'a device that was not in that session uses its QR');
reset role;
update public.table_sessions set opened_at = now() - interval '14 hours', closed_at = now() - interval '13 hours' where id = (select s1 from t);
set local role authenticated;
set local request.jwt.claims = '{"sub":"38000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select is((select (public.join_table(qr5, s1) ->> 'table_number')::int from t), 5, 'a session closed 13 hours ago is ignored');
reset role;
update public.table_sessions set closed_at = now() where id = (select s1 from t);
update public.tables set active = false where id = '38000000-0000-0000-0000-000000000e08';
set local role authenticated;
select is((select (public.join_table(qr5, s1) ->> 'table_number')::int from t), 5, 'an inactive table is ignored');

select * from finish();
rollback;
