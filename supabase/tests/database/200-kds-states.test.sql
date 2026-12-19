begin;
select plan(38);

-- u1 cocina, u2 encargado, u3 dueno, u4 mesero (asignado), u5 cajero; u6 cocina de otro local.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('9c000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-9c@example.invalid', false),
  ('9c000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-9c@example.invalid', false),
  ('9c000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-9c@example.invalid', false),
  ('9c000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-9c@example.invalid', false),
  ('9c000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-9c@example.invalid', false),
  ('9c000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-9c@example.invalid', false);
insert into public.organizations(id, name) values ('9c000000-0000-0000-0000-000000000a01', 'Org 9c');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode, order_mode) values
  ('9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000a01', 'Local 9c', 'local-9c', 'KD2700', 'automatica', 'directo'),
  ('9c000000-0000-0000-0000-000000000b02', '9c000000-0000-0000-0000-000000000a01', 'Local 9c otro', 'local-9co', 'KD2701', 'automatica', 'directo');
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind) values
  ('9c000000-0000-0000-0000-000000000c01', '9c000000-0000-0000-0000-000000000b01', 'Cocina', '92700001', '9c000000-0000-0000-0000-000000000001', 'pin'),
  ('9c000000-0000-0000-0000-000000000c02', '9c000000-0000-0000-0000-000000000b01', 'Encargado', '92700002', '9c000000-0000-0000-0000-000000000002', 'pin'),
  ('9c000000-0000-0000-0000-000000000c03', '9c000000-0000-0000-0000-000000000b01', 'Dueno', '92700003', '9c000000-0000-0000-0000-000000000003', 'pin'),
  ('9c000000-0000-0000-0000-000000000c04', '9c000000-0000-0000-0000-000000000b01', 'Mesero', '92700004', '9c000000-0000-0000-0000-000000000004', 'pin'),
  ('9c000000-0000-0000-0000-000000000c05', '9c000000-0000-0000-0000-000000000b01', 'Cajero', '92700005', '9c000000-0000-0000-0000-000000000005', 'pin'),
  ('9c000000-0000-0000-0000-000000000c06', '9c000000-0000-0000-0000-000000000b02', 'Cocina otro', '92700006', '9c000000-0000-0000-0000-000000000006', 'pin');
insert into public.staff_roles(local_id, staff_id, role) values
  ('9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000c01', 'cocina'),
  ('9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000c02', 'encargado'),
  ('9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000c03', 'dueno'),
  ('9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000c04', 'mesero'),
  ('9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000c05', 'cajero'),
  ('9c000000-0000-0000-0000-000000000b02', '9c000000-0000-0000-0000-000000000c06', 'cocina');
insert into public.tables(id, local_id, number) values
  ('9c000000-0000-0000-0000-000000000e01', '9c000000-0000-0000-0000-000000000b01', 5),
  ('9c000000-0000-0000-0000-000000000e02', '9c000000-0000-0000-0000-000000000b01', 6);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('9c000000-0000-0000-0000-000000000f01', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000e01', 'open', 'qr', '9c000000-0000-0000-0000-000000000c04'),
  ('9c000000-0000-0000-0000-000000000f02', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000e02', 'open', 'qr', '9c000000-0000-0000-0000-000000000c04');
insert into public.categories(id, local_id, name, position, active) values
  ('9c000000-0000-0000-0000-000000001001', '9c000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('9c000000-0000-0000-0000-00000000a001', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000001001', 'Lomo', true, 1, true);
-- d01 enviado y d02 por confirmar en la mesa 5; d03 enviado en la mesa 6.
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, sent_at) values
  ('9c000000-0000-0000-0000-000000000d01', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f01', 'qr', 'sent', '9c000000-0000-0000-0000-00000000ee01', now()),
  ('9c000000-0000-0000-0000-000000000d02', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f01', 'qr', 'pending_confirmation', '9c000000-0000-0000-0000-00000000ee02', null),
  ('9c000000-0000-0000-0000-000000000d03', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f02', 'qr', 'sent', '9c000000-0000-0000-0000-00000000ee03', now());
-- i1 flujo completo; i2 y i3 se rechazan; i4 entregado; i5 de un pedido sin confirmar; i6 unico item de la mesa 6.
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state, preparing_at) values
  ('9c000000-0000-0000-0000-000000001101', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f01', '9c000000-0000-0000-0000-000000000d01', '9c000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'nuevo', null),
  ('9c000000-0000-0000-0000-000000001102', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f01', '9c000000-0000-0000-0000-000000000d01', '9c000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{gluten}'::text[], 'nuevo', null),
  ('9c000000-0000-0000-0000-000000001103', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f01', '9c000000-0000-0000-0000-000000000d01', '9c000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{gluten}'::text[], 'preparando', now()),
  ('9c000000-0000-0000-0000-000000001104', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f01', '9c000000-0000-0000-0000-000000000d01', '9c000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'entregado', now()),
  ('9c000000-0000-0000-0000-000000001105', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f01', '9c000000-0000-0000-0000-000000000d02', '9c000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'nuevo', null),
  ('9c000000-0000-0000-0000-000000001106', '9c000000-0000-0000-0000-000000000b01', '9c000000-0000-0000-0000-000000000f02', '9c000000-0000-0000-0000-000000000d03', '9c000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 500, '{gluten}'::text[], 'nuevo', null);

-- CA-01 / QA-01: cocina avanza, repite (no-op) y deshace.
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated"}';
create temp table r1 as select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'preparando') as j;
reset role;
select is((select j ->> 'changed' from r1), 'true', 'QA-01: cocina moves nuevo to preparando');
select is((select state || ':' || previous_state || ':' || (preparing_at is not null)::text from public.order_items where id = '9c000000-0000-0000-0000-000000001101'),
  'preparando:nuevo:true', 'CA-01: state, previous_state and preparing_at are set');
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated"}';
create temp table r2 as select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'preparando') as j;
reset role;
select is((select j ->> 'changed' from r2), 'false', 'RN-03: the same state is a no-op');
select is((select previous_state from public.order_items where id = '9c000000-0000-0000-0000-000000001101'), 'nuevo', 'RN-03: the no-op keeps previous_state');
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'nuevo');
reset role;
select is((select state || ':' || previous_state || ':' || (preparing_at is null)::text from public.order_items where id = '9c000000-0000-0000-0000-000000001101'),
  'nuevo:preparando:true', 'QA-01: undo preparando to nuevo clears preparing_at');
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'listo')$$, 'P0001', 'invalid_state', 'QA-02: nuevo cannot jump to listo');
select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'preparando');

-- RN-02: el mesero solo puede pasar a listo.
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000004","role":"authenticated"}';
create temp table r3 as select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'listo') as j;
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'preparando')$$, 'P0001', 'forbidden', 'RN-02: mesero cannot undo listo');
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001102', 'preparando')$$, 'P0001', 'forbidden', 'RN-02: mesero cannot start preparing');
reset role;
select is((select j ->> 'state' from r3), 'listo', 'RN-02: mesero can mark listo');
select is((select state || ':' || previous_state || ':' || (ready_at is not null)::text from public.order_items where id = '9c000000-0000-0000-0000-000000001101'),
  'listo:preparando:true', 'CA-01: listo sets ready_at and previous_state');
select is((select count(*)::int from public.notifications where staff_id = '9c000000-0000-0000-0000-000000000c04' and kind = 'listo' and title = 'Mesa 5: Lomo listo'), 1,
  'CA-01: listo notifies the assigned waiter');

-- Encargado deshace listo; dueno no puede deshacer a un estado que no es el previo y vuelve a listo.
update public.order_items set ready_overdue = true, last_reminded_at = now() where id = '9c000000-0000-0000-0000-000000001101';
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated"}';
select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'preparando');
reset role;
select is((select state || ':' || previous_state || ':' || (ready_at is null)::text || ':' || ready_overdue::text || ':' || (last_reminded_at is null)::text
  from public.order_items where id = '9c000000-0000-0000-0000-000000001101'), 'preparando:listo:true:false:true', 'QA-01: encargado undoes listo to preparando');
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'nuevo')$$, 'P0001', 'invalid_state', 'CA-02: undo only goes back to previous_state');
create temp table r4 as select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'listo') as j;
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'nuevo')$$, 'P0001', 'invalid_state', 'QA-02: listo cannot go back to nuevo');
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001104', 'preparando')$$, 'P0001', 'invalid_state', 'QA-02: an entregado item cannot change');
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001102', 'entregado')$$, 'P0001', 'invalid_state', 'QA-02: the KDS cannot set other states');
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001105', 'preparando')$$, 'P0001', 'invalid_state', 'QA-02: an unconfirmed order is not in the KDS');
reset role;
select is((select j ->> 'state' from r4), 'listo', 'QA-01: dueno moves preparando to listo');
select is((select state from public.order_items where id = '9c000000-0000-0000-0000-000000001104'), 'entregado', 'CA-02: a rejected transition leaves the item unchanged');

-- Roles y locales ajenos; sin identidad; anon.
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001102', 'preparando')$$, 'P0001', 'forbidden', 'QA-02: cajero cannot change states');
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000006","role":"authenticated"}';
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001102', 'preparando')$$, 'P0001', 'forbidden', 'QA-02: kitchen of another local is rejected');
set local request.jwt.claims = '{}';
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001102', 'preparando')$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local role anon;
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001102', 'preparando')$$, '42501', null, 'the anon role cannot execute set_item_state');
reset role;

-- CA-03 / QA-03: rechazo por alergeno desde nuevo (cocina) y desde preparando (encargado).
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.reject_item_allergen('9c000000-0000-0000-0000-000000001102');
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated"}';
select public.reject_item_allergen('9c000000-0000-0000-0000-000000001103');
create temp table r5 as select public.reject_item_allergen('9c000000-0000-0000-0000-000000001102') as j;
select throws_ok($$select public.reject_item_allergen('9c000000-0000-0000-0000-000000001101')$$, 'P0001', 'invalid_state', 'RN-04: a listo item cannot be rejected');
select throws_ok($$select public.reject_item_allergen('9c000000-0000-0000-0000-000000001104')$$, 'P0001', 'invalid_state', 'RN-04: an entregado item cannot be rejected');
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001102', 'nuevo')$$, 'P0001', 'invalid_state', 'a rejected item cannot return to the KDS');
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000004","role":"authenticated"}';
select throws_ok($$select public.reject_item_allergen('9c000000-0000-0000-0000-000000001106')$$, 'P0001', 'forbidden', 'RN-02: mesero cannot reject');
set local role anon;
select throws_ok($$select public.reject_item_allergen('9c000000-0000-0000-0000-000000001106')$$, '42501', null, 'the anon role cannot execute reject_item_allergen');
reset role;
select is((select count(*)::int from public.order_items where id in ('9c000000-0000-0000-0000-000000001102', '9c000000-0000-0000-0000-000000001103')
  and state = 'rechazado' and void_reason = 'No se puede sin alérgeno' and rejected_at is not null), 2, 'QA-03: nuevo and preparando items are rejected with the fixed reason');
select is((select string_agg(previous_state, ',' order by id) from public.order_items where id in ('9c000000-0000-0000-0000-000000001102', '9c000000-0000-0000-0000-000000001103')),
  'nuevo,preparando', 'QA-03: previous_state records where the item was');
select is((select j ->> 'changed' from r5), 'false', 'rejecting twice is a no-op');
select is((select count(*)::int from public.notifications where staff_id = '9c000000-0000-0000-0000-000000000c04' and kind = 'alergeno_rechazado' and title = 'Mesa 5: Lomo rechazado'), 2,
  'CA-03: each rejection notifies the assigned waiter once');
-- i1 e i4 entregado (1000 c/u) siguen sumando; i2 e i3 rechazados no; i5 es de un pedido sin confirmar (todavía no se cobra).
select is(private.session_balance('9c000000-0000-0000-0000-000000000f01'), 2000::bigint, 'QA-03: rejected and unconfirmed items do not count toward the total');
select is((select count(*)::int from public.audit_log where action = 'reject_item_allergen' and entity_id = '9c000000-0000-0000-0000-000000001102'), 1, 'the rejection is audited once');

-- RN-04: rechazar el unico item cierra la mesa sin saldo.
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.reject_item_allergen('9c000000-0000-0000-0000-000000001106');
reset role;
select is((select status from public.table_sessions where id = '9c000000-0000-0000-0000-000000000f02'), 'closed', 'RN-04: rejecting the last item closes the session');
select is((select status from public.table_sessions where id = '9c000000-0000-0000-0000-000000000f01'), 'open', 'RN-04: a session with pending items stays open');
-- Una suscripcion pausada bloquea la cocina.
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'local', '9c000000-0000-0000-0000-000000000b01', id, 'mensual', 'paused' from public.plans where key = 'entrada';
set local role authenticated;
set local request.jwt.claims = '{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_item_state('9c000000-0000-0000-0000-000000001101', 'preparando')$$, 'P0001', 'subscription_paused', 'a paused subscription blocks set_item_state');
select throws_ok($$select public.reject_item_allergen('9c000000-0000-0000-0000-000000001105')$$, 'P0001', 'subscription_paused', 'a paused subscription blocks reject_item_allergen');
reset role;
select * from finish();
rollback;
