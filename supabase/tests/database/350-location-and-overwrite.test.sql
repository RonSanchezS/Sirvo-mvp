begin;
select plan(19);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('35000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'enc35@example.invalid', false),
  ('35000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'cerca35@example.invalid', true),
  ('35000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'lejos35@example.invalid', true),
  ('35000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'ajeno35@example.invalid', true);
insert into public.organizations(id, name) values ('35000000-0000-0000-0000-000000000a01', 'Org 35');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000a01', 'Local 35', 'local-35', 'AB3535');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '35000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind) values
  ('35000000-0000-0000-0000-000000000c01', '35000000-0000-0000-0000-000000000b01', 'Enc', '70003501', '35000000-0000-0000-0000-000000000001', 'pin');
insert into public.staff_roles(local_id, staff_id, role) values
  ('35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000c01', 'encargado');
insert into public.zones(id, local_id, name) values
  ('35000000-0000-0000-0000-000000000d01', '35000000-0000-0000-0000-000000000b01', 'Terraza');
insert into public.tables(id, local_id, number, active) values
  ('35000000-0000-0000-0000-000000000e01', '35000000-0000-0000-0000-000000000b01', 1, true),
  ('35000000-0000-0000-0000-000000000e02', '35000000-0000-0000-0000-000000000b01', 2, false);
create temp table before_tables as select id, qr_token, nfc_token from public.tables where local_id = '35000000-0000-0000-0000-000000000b01';
-- La mesa ya tuvo su primer pedido confirmado: sin ubicación, cualquier celular pediría directo.
insert into public.table_sessions(id, local_id, table_id, status, opened_via, first_order_confirmed) values
  ('35000000-0000-0000-0000-000000000f01', '35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000e01', 'open', 'qr', true);
insert into public.session_devices(local_id, session_id, device_uid) values
  ('35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000f01', '35000000-0000-0000-0000-000000000002'),
  ('35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000f01', '35000000-0000-0000-0000-000000000003');
insert into public.categories(id, local_id, name, position, active) values
  ('35000000-0000-0000-0000-000000001001', '35000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('35000000-0000-0000-0000-00000000a001', '35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('35000000-0000-0000-0000-00000000b001', '35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-00000000a001', 'Unica', 1000, 1);
create function pg_temp.fill_cart(p_device uuid) returns void language sql as $$
  insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids, qty, unit_price_cents, allergens, reserved_until)
  values ('35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000f01', p_device, '35000000-0000-0000-0000-00000000a001',
    '35000000-0000-0000-0000-00000000b001', '{}', '{}', 1, 1000, '{}', now() + interval '5 minutes');
$$;
select pg_temp.fill_cart('35000000-0000-0000-0000-000000000002');
select pg_temp.fill_cart('35000000-0000-0000-0000-000000000003');

-- Sin ubicación configurada
set local role authenticated;
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.verify_location('35000000-0000-0000-0000-000000000f01', -17.7833, -63.1821, 10)$$, 'P0001', 'invalid_state', 'a local without location cannot verify');

-- El encargado la configura
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$update public.locals set latitude = -17.7833 where id = '35000000-0000-0000-0000-000000000b01'$$, '23514', null, 'latitude needs longitude');
select lives_ok($$update public.locals set latitude = -17.7833, longitude = -63.1821 where id = '35000000-0000-0000-0000-000000000b01'$$, 'manager sets the location');
select is((select latitude from public.local_manager_settings_v), -17.7833::double precision, 'the manager reads it back');
reset role;
select is((select count(*)::int from public.audit_log where action = 'local_settings_update' and local_id = '35000000-0000-0000-0000-000000000b01'
  and (after ->> 'latitude')::double precision = -17.7833), 1, 'the location change is audited');
set local role anon;
select throws_ok($$select latitude from public.locals$$, '42501', null, 'the public cannot read the location');
reset role;

-- Comensal cerca y comensal lejos
set local role authenticated;
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select is(public.verify_location('35000000-0000-0000-0000-000000000f01', -17.7834, -63.1822, 20), true, 'a phone in the local is verified');
select is(public.submit_order('35000000-0000-0000-0000-000000000f01', '35000000-0000-0000-0000-000000000901') ->> 'status', 'sent', 'its order goes straight to the kitchen');
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
select is(public.verify_location('35000000-0000-0000-0000-000000000f01', -17.8, -63.2, 5000), false, 'a far phone is not verified, whatever accuracy it claims');
select is(public.submit_order('35000000-0000-0000-0000-000000000f01', '35000000-0000-0000-0000-000000000902') ->> 'status', 'pending_confirmation', 'its order waits for the waiter even with the table confirmed');
select throws_ok($$select public.verify_location('35000000-0000-0000-0000-000000000f01', 200, 0, 1)$$, 'P0001', 'invalid_state', 'impossible coordinates are rejected');
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000004","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.verify_location('35000000-0000-0000-0000-000000000f01', -17.7833, -63.1821, 1)$$, 'P0001', 'forbidden', 'a phone outside the table cannot verify');
reset role;

-- Confirmado por el mesero, ese celular ya es de confianza
update public.orders set status = 'sent', sent_at = now() where idempotency_key = '35000000-0000-0000-0000-000000000902';
select pg_temp.fill_cart('35000000-0000-0000-0000-000000000003');
set local role authenticated;
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
select is(public.submit_order('35000000-0000-0000-0000-000000000f01', '35000000-0000-0000-0000-000000000903') ->> 'status', 'sent', 'a phone the waiter confirmed orders directly afterwards');

-- Mesas: sobrescribir
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(public.tables_bulk_create('35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000d01', 1, 2),
  '{"created": [], "updated": [], "skipped": [1, 2]}'::jsonb, 'without overwrite existing tables are untouched');
select is(public.tables_bulk_create('35000000-0000-0000-0000-000000000b01', '35000000-0000-0000-0000-000000000d01', 1, 3, true),
  '{"created": [3], "updated": [1, 2], "skipped": []}'::jsonb, 'overwrite updates the existing ones and creates the rest');
reset role;
select is((select count(*)::int from public.tables where local_id = '35000000-0000-0000-0000-000000000b01' and active
  and zone_id = '35000000-0000-0000-0000-000000000d01'), 3, 'all are active in the chosen zone');
select is((select count(*)::int from public.tables t join before_tables b using (id, qr_token, nfc_token)), 2, 'printed QR and NFC still work');
select is((select count(*)::int from public.audit_log where action = 'overwrite_tables' and local_id = '35000000-0000-0000-0000-000000000b01'), 1, 'overwriting is audited');
set local role authenticated;
set local request.jwt.claims = '{"sub":"35000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.tables_bulk_create('35000000-0000-0000-0000-000000000b01', null, 1, 2, true)$$, 'P0001', 'forbidden', 'a diner cannot overwrite tables');

select * from finish();
rollback;
