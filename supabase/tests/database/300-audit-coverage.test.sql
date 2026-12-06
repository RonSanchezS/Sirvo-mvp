-- SCRUM-36 (F6.2): cada una de las ocho acciones sensibles deja exactamente una fila en audit_log con
-- local, acción, entidad, id, actor de la sesión y antes/después/motivo; y un local no ve ni escribe la auditoría de otro.
begin;
select plan(23);

-- Local b01 (A): u1 -> c01 mesero, u2 -> c02 encargado, u4 -> c04 mesero (destino del reseteo de PIN).
-- Local b02 (B): u6 -> c11 encargado.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('a3600000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a36@example.invalid', false),
  ('a3600000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a36@example.invalid', false),
  ('a3600000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-a36@example.invalid', false),
  ('a3600000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-a36@example.invalid', false);
insert into public.organizations(id, name) values ('a3600000-0000-0000-0000-000000000a01', 'Org a36');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000a01', 'Local a36', 'local-a36', 'AU3600'),
  ('a3600000-0000-0000-0000-000000000b02', 'a3600000-0000-0000-0000-000000000a01', 'Local a36 otro', 'local-a36b', 'AU3601');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', 'a3600000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('a3600000-0000-0000-0000-000000000c01', 'a3600000-0000-0000-0000-000000000b01', 'Mesero', '93600001', 'pin', 'a3600000-0000-0000-0000-000000000001'),
  ('a3600000-0000-0000-0000-000000000c02', 'a3600000-0000-0000-0000-000000000b01', 'Encargado', '93600002', 'pin', 'a3600000-0000-0000-0000-000000000002'),
  ('a3600000-0000-0000-0000-000000000c04', 'a3600000-0000-0000-0000-000000000b01', 'Mesero 2', '93600004', 'pin', 'a3600000-0000-0000-0000-000000000004'),
  ('a3600000-0000-0000-0000-000000000c11', 'a3600000-0000-0000-0000-000000000b02', 'Encargado otro', '93600011', 'pin', 'a3600000-0000-0000-0000-000000000006');
insert into public.staff_roles(local_id, staff_id, role) values
  ('a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000c01', 'mesero'),
  ('a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000c02', 'encargado'),
  ('a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000c04', 'mesero'),
  ('a3600000-0000-0000-0000-000000000b02', 'a3600000-0000-0000-0000-000000000c11', 'encargado');
update public.staff set locked = true, failed_pin_attempts = 5 where id = 'a3600000-0000-0000-0000-000000000c04';
insert into public.tables(id, local_id, number, active) values
  ('a3600000-0000-0000-0000-000000000e01', 'a3600000-0000-0000-0000-000000000b01', 1, true),
  ('a3600000-0000-0000-0000-000000000e02', 'a3600000-0000-0000-0000-000000000b01', 2, true),
  ('a3600000-0000-0000-0000-000000000e03', 'a3600000-0000-0000-0000-000000000b01', 3, true),
  ('a3600000-0000-0000-0000-000000000e04', 'a3600000-0000-0000-0000-000000000b01', 4, true),
  ('a3600000-0000-0000-0000-000000000e05', 'a3600000-0000-0000-0000-000000000b01', 5, true);
-- f01: anulación. f02: devolución (saldo -1500). f03: traslado a e04. f05: liberación.
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('a3600000-0000-0000-0000-000000000f01', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000e01', 'open', 'mesero', 'a3600000-0000-0000-0000-000000000c01'),
  ('a3600000-0000-0000-0000-000000000f02', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000e02', 'open', 'mesero', 'a3600000-0000-0000-0000-000000000c01'),
  ('a3600000-0000-0000-0000-000000000f03', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000e03', 'open', 'mesero', 'a3600000-0000-0000-0000-000000000c01'),
  ('a3600000-0000-0000-0000-000000000f05', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000e05', 'open', 'mesero', 'a3600000-0000-0000-0000-000000000c01');
insert into public.categories(id, local_id, name, position, active) values
  ('a3600000-0000-0000-0000-000000001001', 'a3600000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('a3600000-0000-0000-0000-00000000d001', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('a3600000-0000-0000-0000-00000000a001', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-00000000d001', 'Unica', 1000, 0);
insert into public.orders(id, local_id, session_id, device_uid, source, status, idempotency_key, sent_at) values
  ('a3600000-0000-0000-0000-000000000d01', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000f01', null, 'mesero', 'sent', 'a3600000-0000-0000-0000-000000000ed1', now()),
  ('a3600000-0000-0000-0000-000000000d02', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000f02', null, 'mesero', 'sent', 'a3600000-0000-0000-0000-000000000ed2', now());
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('a3600000-0000-0000-0000-000000000101', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000f01', 'a3600000-0000-0000-0000-000000000d01', 'a3600000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'nuevo'),
  ('a3600000-0000-0000-0000-000000000102', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000f01', 'a3600000-0000-0000-0000-000000000d01', 'a3600000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 2000, '{}', 'entregado'),
  ('a3600000-0000-0000-0000-000000000201', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000f02', 'a3600000-0000-0000-0000-000000000d02', 'a3600000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1500, '{}', 'entregado'),
  ('a3600000-0000-0000-0000-000000000202', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000f02', 'a3600000-0000-0000-0000-000000000d02', 'a3600000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1500, '{}', 'anulado');
insert into public.payments(local_id, session_id, kind, method, amount_cents, staff_id, idempotency_key) values
  ('a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000f02', 'payment', 'efectivo', 3000, 'a3600000-0000-0000-0000-000000000c01', 'a3600000-0000-0000-0000-000000000ee1');

-- Forma de una fila: local|usuario|personal|entidad|id|antes|después|motivo. Más de una fila rompe la igualdad.
create function pg_temp.audit_row(p_action text, p_entity_id uuid, p_before text, p_after text) returns text
language sql as $$
  select string_agg(concat_ws('|', local_id, actor_user_id, actor_staff_id, entity, entity_id,
    coalesce(before ->> p_before, '-'), coalesce(after ->> p_after, '-'), coalesce(reason, '-')), ',')
  from public.audit_log where action = p_action and entity_id = p_entity_id;
$$;

-- 1. Anulación con motivo (QA-01, QA-03) (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.void_item('a3600000-0000-0000-0000-000000000101', ' Cliente cambió ')$$, 'the waiter voids a new item');
reset role;
select is(pg_temp.audit_row('void_item', 'a3600000-0000-0000-0000-000000000101', 'state', 'state'),
  'a3600000-0000-0000-0000-000000000b01|a3600000-0000-0000-0000-000000000001|a3600000-0000-0000-0000-000000000c01|order_item|a3600000-0000-0000-0000-000000000101|nuevo|anulado|Cliente cambió',
  'QA-03: the void is audited once with actor, transition nuevo -> anulado and the trimmed reason');

-- 2. Devolución (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$select public.register_refund('a3600000-0000-0000-0000-000000000f02', 'a3600000-0000-0000-0000-000000000202',
  'efectivo', 1500, 'Plato frío', 'a3600000-0000-0000-0000-000000000ee2')$$, 'the manager registers a refund');
reset role;
select is(pg_temp.audit_row('register_refund',
    (select id from public.payments where idempotency_key = 'a3600000-0000-0000-0000-000000000ee2'), 'amount_cents', 'amount_cents'),
  concat_ws('|', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000002', 'a3600000-0000-0000-0000-000000000c02',
    'payment', (select id from public.payments where idempotency_key = 'a3600000-0000-0000-0000-000000000ee2'), '-', '1500', 'Plato frío'),
  'the refund is audited once with actor, amount and reason');

-- 3. Cambio de precio (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$update public.dish_portions set price_cents = 1200 where id = 'a3600000-0000-0000-0000-00000000a001'$$,
  'the manager changes a portion price');
reset role;
select is(pg_temp.audit_row('price_change', 'a3600000-0000-0000-0000-00000000a001', 'price_cents', 'price_cents'),
  'a3600000-0000-0000-0000-000000000b01|a3600000-0000-0000-0000-000000000002|a3600000-0000-0000-0000-000000000c02|dish_portion|a3600000-0000-0000-0000-00000000a001|1000|1200|-',
  'the price change is audited once with actor and old/new price');

-- 4. Reseteo de PIN (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$select public.staff_reset_pin('a3600000-0000-0000-0000-000000000c04')$$, 'the manager resets a PIN');
reset role;
select is(pg_temp.audit_row('reset_pin', 'a3600000-0000-0000-0000-000000000c04', 'locked', 'locked'),
  'a3600000-0000-0000-0000-000000000b01|a3600000-0000-0000-0000-000000000002|a3600000-0000-0000-0000-000000000c02|staff|a3600000-0000-0000-0000-000000000c04|true|false|-',
  'the PIN reset is audited once with the manager as actor and the unlock');

-- 5. Traslado (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.transfer_session('a3600000-0000-0000-0000-000000000f03', 'a3600000-0000-0000-0000-000000000e04')$$,
  'the waiter transfers a session');
reset role;
select is(pg_temp.audit_row('transfer_session', 'a3600000-0000-0000-0000-000000000f03', 'table_id', 'table_id'),
  'a3600000-0000-0000-0000-000000000b01|a3600000-0000-0000-0000-000000000001|a3600000-0000-0000-0000-000000000c01|table_session|a3600000-0000-0000-0000-000000000f03|a3600000-0000-0000-0000-000000000e03|a3600000-0000-0000-0000-000000000e04|-',
  'the transfer is audited once with actor and origin/destination table');

-- 6. Liberación con motivo (QA-03) (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.release_table('a3600000-0000-0000-0000-000000000f05', ' Se fueron ')$$, 'the waiter releases a table');
reset role;
select is(pg_temp.audit_row('release_table', 'a3600000-0000-0000-0000-000000000f05', 'status', 'status'),
  'a3600000-0000-0000-0000-000000000b01|a3600000-0000-0000-0000-000000000001|a3600000-0000-0000-0000-000000000c01|table_session|a3600000-0000-0000-0000-000000000f05|open|closed|Se fueron',
  'QA-03: the release is audited once with actor, transition open -> closed and the trimmed reason');

-- 7. Cierre de turno (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.start_shift();
select lives_ok($$select public.close_shift(null)$$, 'the waiter closes the shift');
reset role;
select is(pg_temp.audit_row('close_shift',
    (select id from public.shifts where staff_id = 'a3600000-0000-0000-0000-000000000c01'), 'ended_at', 'handed_over_to'),
  concat_ws('|', 'a3600000-0000-0000-0000-000000000b01', 'a3600000-0000-0000-0000-000000000001', 'a3600000-0000-0000-0000-000000000c01',
    'shift', (select id from public.shifts where staff_id = 'a3600000-0000-0000-0000-000000000c01'), '-', 'a3600000-0000-0000-0000-000000000c02', '-'),
  'the shift close is audited once with actor, open shift before and the handover after');

-- 8. Cambio de ajustes (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$update public.locals set ready_timeout_min = 10 where id = 'a3600000-0000-0000-0000-000000000b01'$$,
  'the manager changes a setting');
reset role;
select is(pg_temp.audit_row('local_settings_update', 'a3600000-0000-0000-0000-000000000b01', 'ready_timeout_min', 'ready_timeout_min'),
  'a3600000-0000-0000-0000-000000000b01|a3600000-0000-0000-0000-000000000002|a3600000-0000-0000-0000-000000000c02|local|a3600000-0000-0000-0000-000000000b01|5|10|-',
  'the settings change is audited once with actor and old/new value');

-- QA-02: el encargado del local B no lee ni escribe la auditoría del local A (7).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3600000-0000-0000-0000-000000000006","role":"authenticated"}';
select throws_ok($$select count(*) from public.audit_log where local_id = 'a3600000-0000-0000-0000-000000000b01'$$,
  '42501', null, 'QA-02: another local cannot read the audit log');
select throws_ok($$insert into public.audit_log (local_id, action, entity) values ('a3600000-0000-0000-0000-000000000b01', 'x', 'x')$$,
  '42501', null, 'QA-02: another local cannot insert audit rows');
select throws_ok($$delete from public.audit_log where local_id = 'a3600000-0000-0000-0000-000000000b01'$$,
  '42501', null, 'QA-02: another local cannot delete audit rows');
select throws_ok($$select private.audit('a3600000-0000-0000-0000-000000000b01', 'x', 'x', null, null, null, null)$$,
  '42501', null, 'QA-02: private.audit cannot be called from the API');
select throws_ok($$select public.void_item('a3600000-0000-0000-0000-000000000102', 'x')$$,
  'P0001', 'forbidden', 'QA-02: another local cannot run a sensitive action on local A');
select lives_ok($$update public.locals set ready_timeout_min = 30 where id = 'a3600000-0000-0000-0000-000000000b01'$$,
  'QA-02: updating the settings of another local is a silent no-op');
reset role;
select is((select count(*)::int from public.audit_log where local_id = 'a3600000-0000-0000-0000-000000000b01'
  and actor_user_id = 'a3600000-0000-0000-0000-000000000006'), 0, 'QA-02: no audit row of local A carries the other local''s user');

select * from finish();
rollback;
