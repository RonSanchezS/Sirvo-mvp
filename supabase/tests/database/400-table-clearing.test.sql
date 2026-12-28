-- Estado «Por recoger» (docs/plan-mesa-por-recoger.md, R1).
begin;
select plan(27);

-- Local b01: u1 -> c01 mesero, u2 -> c02 encargado, u3 -> c03 dueño, u4 -> c04 cajero, u5 -> c05 cocina.
-- Local b02: u6 -> c06 mesero.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('40a00000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-400@example.invalid', false),
  ('40a00000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-400@example.invalid', false),
  ('40a00000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-400@example.invalid', false),
  ('40a00000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-400@example.invalid', false),
  ('40a00000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-400@example.invalid', false),
  ('40a00000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-400@example.invalid', false);
insert into public.organizations(id, name) values ('40a00000-0000-0000-0000-000000000a01', 'Org 400');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000a01', 'Local 400', 'local-400', 'TC4000'),
  ('40a00000-0000-0000-0000-000000000b02', '40a00000-0000-0000-0000-000000000a01', 'Local 400 otro', 'local-400b', 'TC4001');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '40a00000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('40a00000-0000-0000-0000-000000000c01', '40a00000-0000-0000-0000-000000000b01', 'Mesero', '94000001', 'pin', '40a00000-0000-0000-0000-000000000001'),
  ('40a00000-0000-0000-0000-000000000c02', '40a00000-0000-0000-0000-000000000b01', 'Encargado', '94000002', 'pin', '40a00000-0000-0000-0000-000000000002'),
  ('40a00000-0000-0000-0000-000000000c03', '40a00000-0000-0000-0000-000000000b01', 'Dueño', '94000003', 'pin', '40a00000-0000-0000-0000-000000000003'),
  ('40a00000-0000-0000-0000-000000000c04', '40a00000-0000-0000-0000-000000000b01', 'Cajero', '94000004', 'pin', '40a00000-0000-0000-0000-000000000004'),
  ('40a00000-0000-0000-0000-000000000c05', '40a00000-0000-0000-0000-000000000b01', 'Cocina', '94000005', 'pin', '40a00000-0000-0000-0000-000000000005'),
  ('40a00000-0000-0000-0000-000000000c06', '40a00000-0000-0000-0000-000000000b02', 'Mesero otro', '94000006', 'pin', '40a00000-0000-0000-0000-000000000006');
insert into public.staff_roles(local_id, staff_id, role) values
  ('40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000c01', 'mesero'),
  ('40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000c02', 'encargado'),
  ('40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000c03', 'dueno'),
  ('40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000c04', 'cajero'),
  ('40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000c05', 'cocina'),
  ('40a00000-0000-0000-0000-000000000b02', '40a00000-0000-0000-0000-000000000c06', 'mesero');
insert into public.tables(id, local_id, number, active) values
  ('40a00000-0000-0000-0000-000000000e01', '40a00000-0000-0000-0000-000000000b01', 1, true),
  ('40a00000-0000-0000-0000-000000000e02', '40a00000-0000-0000-0000-000000000b01', 2, true),
  ('40a00000-0000-0000-0000-000000000e03', '40a00000-0000-0000-0000-000000000b01', 3, true),
  ('40a00000-0000-0000-0000-000000000e04', '40a00000-0000-0000-0000-000000000b01', 4, true),
  ('40a00000-0000-0000-0000-000000000e05', '40a00000-0000-0000-0000-000000000b01', 5, true),
  ('40a00000-0000-0000-0000-000000000e06', '40a00000-0000-0000-0000-000000000b01', 6, true),
  ('40a00000-0000-0000-0000-000000000e07', '40a00000-0000-0000-0000-000000000b01', 7, true),
  ('40a00000-0000-0000-0000-000000000e08', '40a00000-0000-0000-0000-000000000b01', 8, true);
-- Con platos: f01 mesa 1 (entregado, sin pagar), f02 mesa 2 (en cocina), f04 mesa 4. Sin platos: f03 mesa 3, f05 mesa 5.
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('40a00000-0000-0000-0000-000000000f01', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000e01', 'open', 'mesero', '40a00000-0000-0000-0000-000000000c01'),
  ('40a00000-0000-0000-0000-000000000f02', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000e02', 'open', 'mesero', '40a00000-0000-0000-0000-000000000c01'),
  ('40a00000-0000-0000-0000-000000000f03', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000e03', 'open', 'mesero', '40a00000-0000-0000-0000-000000000c01'),
  ('40a00000-0000-0000-0000-000000000f04', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000e04', 'open', 'mesero', '40a00000-0000-0000-0000-000000000c01'),
  ('40a00000-0000-0000-0000-000000000f05', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000e05', 'open', 'mesero', '40a00000-0000-0000-0000-000000000c01');
insert into public.categories(id, local_id, name, position, active) values ('40a00000-0000-0000-0000-000000000701', '40a00000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('40a00000-0000-0000-0000-000000000801', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000701', 'Sopa', true, 1, true);
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, sent_at) values
  ('40a00000-0000-0000-0000-000000000d01', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000f01', 'mesero', 'sent', '40a00000-0000-0000-0000-000000000ed1', now()),
  ('40a00000-0000-0000-0000-000000000d02', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000f02', 'mesero', 'sent', '40a00000-0000-0000-0000-000000000ed2', now()),
  ('40a00000-0000-0000-0000-000000000d04', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000f04', 'mesero', 'sent', '40a00000-0000-0000-0000-000000000ed4', now());
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('40a00000-0000-0000-0000-000000000101', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000f01', '40a00000-0000-0000-0000-000000000d01', '40a00000-0000-0000-0000-000000000801', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'entregado'),
  ('40a00000-0000-0000-0000-000000000201', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000f02', '40a00000-0000-0000-0000-000000000d02', '40a00000-0000-0000-0000-000000000801', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'nuevo'),
  ('40a00000-0000-0000-0000-000000000401', '40a00000-0000-0000-0000-000000000b01', '40a00000-0000-0000-0000-000000000f04', '40a00000-0000-0000-0000-000000000d04', '40a00000-0000-0000-0000-000000000801', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'nuevo');

-- Permisos (4).
select ok(has_function_privilege('authenticated', 'public.clear_table(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.clear_table(uuid)', 'execute'), 'only signed-in users can call clear_table');
select ok(not has_function_privilege('authenticated', 'private.mark_table_clearing()', 'execute')
  and not has_function_privilege('authenticated', 'private.reject_used_table_delete()', 'execute'), 'the trigger functions are not callable');
select ok(not has_column_privilege('authenticated', 'public.tables', 'needs_clearing_since', 'insert')
  and not has_column_privilege('authenticated', 'public.tables', 'needs_clearing_since', 'update'), 'clients have no write grant on the mark');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$update public.tables set needs_clearing_since = now() where id = '40a00000-0000-0000-0000-000000000e01'$$, '42501', null, 'not even the owner writes the mark directly');

-- Cierres y traslados (8).
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.register_payment('40a00000-0000-0000-0000-000000000f01', 'efectivo', 1000, null, '40a00000-0000-0000-0000-000000000ee1');
select public.release_table('40a00000-0000-0000-0000-000000000f02', 'Se fueron');
select public.release_table('40a00000-0000-0000-0000-000000000f03', 'Abierta por error');
select public.transfer_session('40a00000-0000-0000-0000-000000000f04', '40a00000-0000-0000-0000-000000000e06');
select public.transfer_session('40a00000-0000-0000-0000-000000000f05', '40a00000-0000-0000-0000-000000000e07');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e01'), true, 'a full payment marks the table, and the waiter reads the mark');
reset role;
select is((select status from public.table_sessions where id = '40a00000-0000-0000-0000-000000000f01'), 'closed', 'the full payment closed the session');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e02'), true, 'releasing a table marks it even if all its items end up voided');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e03'), false, 'releasing a table without items leaves it free');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e04'), true, 'a transfer with items marks the origin table');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e06'), false, 'the destination table is not marked');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e05'), false, 'a transfer without items leaves the origin free');
select is((select count(*)::int from public.tables where local_id = '40a00000-0000-0000-0000-000000000b01' and needs_clearing_since is not null), 3, 'no other table is marked');

-- Una sesión nueva sin platos no borra la marca, ni al abrir ni al liberar (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.staff_open_table('40a00000-0000-0000-0000-000000000e01');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e01'), true, 'opening a new session keeps the mark');
select public.release_table((select id from public.table_sessions where table_id = '40a00000-0000-0000-0000-000000000e01' and status = 'open'), 'Abierta por error');
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e01'), true, 'closing that empty session keeps the mark');

-- Quién puede recoger (4).
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.clear_table('40a00000-0000-0000-0000-000000000e01')$$, 'P0001', 'forbidden', 'a cashier cannot clear a table');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.clear_table('40a00000-0000-0000-0000-000000000e01')$$, 'P0001', 'forbidden', 'the kitchen cannot clear a table');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000006","role":"authenticated"}';
select throws_ok($$select public.clear_table('40a00000-0000-0000-0000-000000000e01')$$, 'P0001', 'forbidden', 'a waiter of another local cannot clear a table');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.clear_table('40a00000-0000-0000-0000-000000000eff')$$, 'P0001', 'not_found', 'an unknown table is not found');

-- Recoger y repetir (7).
reset role;
delete from realtime.messages;
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(public.clear_table('40a00000-0000-0000-0000-000000000e01'), '{"table_id":"40a00000-0000-0000-0000-000000000e01","changed":true}'::jsonb, 'the waiter clears the table');
select is(public.clear_table('40a00000-0000-0000-0000-000000000e01'), '{"table_id":"40a00000-0000-0000-0000-000000000e01","changed":false}'::jsonb, 'clearing twice is a no-op');
reset role;
select is((select needs_clearing_since is not null from public.tables where id = '40a00000-0000-0000-0000-000000000e01'), false, 'the cleared table is free');
select is((select count(*)::int from public.audit_log where action = 'clear_table' and entity = 'table' and entity_id = '40a00000-0000-0000-0000-000000000e01'
  and local_id = '40a00000-0000-0000-0000-000000000b01' and actor_staff_id = '40a00000-0000-0000-0000-000000000c01'
  and before ->> 'needs_clearing_since' is not null and after ->> 'needs_clearing_since' is null), 1, 'clearing is audited once with its actor');
select is((select array_agg(payload) from realtime.messages where topic = 'local:40a00000-0000-0000-0000-000000000b01:floor'),
  array['{"type":"tables","id":"40a00000-0000-0000-0000-000000000e01"}'::jsonb], 'the floor gets a single notice');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000002","role":"authenticated"}';
select is(public.clear_table('40a00000-0000-0000-0000-000000000e02') ->> 'changed', 'true', 'the manager can clear a table');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40a00000-0000-0000-0000-000000000003","role":"authenticated"}';
select is(public.clear_table('40a00000-0000-0000-0000-000000000e04') ->> 'changed', 'true', 'the owner can clear a table');

-- Borrar mesas: con historial sigue fallando con el código que espera la web; sin él se puede (2).
select throws_ok($$delete from public.tables where id = '40a00000-0000-0000-0000-000000000e01'$$, '23503', null, 'a table with sessions cannot be deleted');
delete from public.tables where id = '40a00000-0000-0000-0000-000000000e08';
select is((select count(*)::int from public.tables where id = '40a00000-0000-0000-0000-000000000e08'), 0, 'an unused table can be deleted');

select * from finish();
rollback;
