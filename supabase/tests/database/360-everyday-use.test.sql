begin;
select plan(11);

-- Fallas del uso diario: mesa trasladada, pedido anulado plato por plato y mesa desactivada con gente.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('36000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'enc36@example.invalid', false),
  ('36000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'primero36@example.invalid', true),
  ('36000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'segundo36@example.invalid', true);
insert into public.organizations(id, name) values ('36000000-0000-0000-0000-000000000a01', 'Org 36');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('36000000-0000-0000-0000-000000000b01', '36000000-0000-0000-0000-000000000a01', 'Local 36', 'local-36', 'AB3636');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '36000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind) values
  ('36000000-0000-0000-0000-000000000c01', '36000000-0000-0000-0000-000000000b01', 'Enc', '70003601', '36000000-0000-0000-0000-000000000001', 'pin');
insert into public.staff_roles(local_id, staff_id, role) values
  ('36000000-0000-0000-0000-000000000b01', '36000000-0000-0000-0000-000000000c01', 'encargado');
insert into public.tables(id, local_id, number) values
  ('36000000-0000-0000-0000-000000000e05', '36000000-0000-0000-0000-000000000b01', 5),
  ('36000000-0000-0000-0000-000000000e08', '36000000-0000-0000-0000-000000000b01', 8);
create temp table t as select (select qr_token from public.tables where id = '36000000-0000-0000-0000-000000000e05') as qr5,
  null::uuid as first_session, null::uuid as second_session;
grant select, update on t to authenticated;
insert into public.categories(id, local_id, name, position, active) values
  ('36000000-0000-0000-0000-000000001001', '36000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('36000000-0000-0000-0000-00000000a001', '36000000-0000-0000-0000-000000000b01', '36000000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);

-- 1. El primer grupo pasa de la mesa 5 a la 8 y otro grupo se sienta en la 5.
set local role authenticated;
set local request.jwt.claims = '{"sub":"36000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
update t set first_session = (public.join_table(qr5) ->> 'session_id')::uuid;
set local request.jwt.claims = '{"sub":"36000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.transfer_session((select first_session from t), '36000000-0000-0000-0000-000000000e08')$$, 'the party moves to table 8');
set local request.jwt.claims = '{"sub":"36000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
update t set second_session = (public.join_table(qr5) ->> 'session_id')::uuid;
select isnt((select second_session from t), (select first_session from t), 'a new party at table 5 opens its own session');
set local request.jwt.claims = '{"sub":"36000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
select is((public.join_table((select qr5 from t)) ->> 'session_id')::uuid, (select first_session from t), 'a moved phone that reloads stays with its party');
select is((public.join_table((select qr5 from t)) ->> 'table_number')::int, 8, 'and sees its new table number');

-- 2. Un pedido por confirmar anulado plato por plato no deja la mesa sin poder cerrarse.
reset role;
insert into public.orders(id, local_id, session_id, device_uid, source, status, idempotency_key, sent_at) values
  ('36000000-0000-0000-0000-000000000901', '36000000-0000-0000-0000-000000000b01', (select first_session from t), '36000000-0000-0000-0000-000000000002', 'qr', 'pending_confirmation', gen_random_uuid(), null),
  ('36000000-0000-0000-0000-000000000902', '36000000-0000-0000-0000-000000000b01', (select first_session from t), '36000000-0000-0000-0000-000000000002', 'qr', 'sent', gen_random_uuid(), now());
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state)
select x.id, '36000000-0000-0000-0000-000000000b01', (select first_session from t), x.o, '36000000-0000-0000-0000-00000000a001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', x.s
from (values ('36000000-0000-0000-0000-000000000911'::uuid, '36000000-0000-0000-0000-000000000901'::uuid, 'nuevo'),
             ('36000000-0000-0000-0000-000000000912'::uuid, '36000000-0000-0000-0000-000000000901'::uuid, 'nuevo'),
             ('36000000-0000-0000-0000-000000000913'::uuid, '36000000-0000-0000-0000-000000000902'::uuid, 'entregado')) x(id, o, s);
set local role authenticated;
set local request.jwt.claims = '{"sub":"36000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.void_item('36000000-0000-0000-0000-000000000911', 'No lo pidieron')$$, 'the first item is voided');
select lives_ok($$select public.register_payment((select first_session from t), 'efectivo', 1000, null, gen_random_uuid())$$, 'the bill is paid');
select is((select status from public.table_sessions where id = (select first_session from t)), 'open', 'an item still waiting for confirmation keeps the table open');
select lives_ok($$select public.void_item('36000000-0000-0000-0000-000000000912', 'No lo pidieron')$$, 'the last item is voided');
select is((select status from public.table_sessions where id = (select first_session from t)), 'closed', 'with nothing left to confirm the paid table closes');

-- 3. Una mesa con gente no se desactiva: saldría del salón con su cuenta abierta.
select throws_ok($$update public.tables set active = false where id = '36000000-0000-0000-0000-000000000e05'$$, 'P0001', 'invalid_state', 'a table with an open session cannot be deactivated');
select lives_ok($$update public.tables set active = false where id = '36000000-0000-0000-0000-000000000e08'$$, 'a free table can');

select * from finish();
rollback;
