begin;
select plan(7);

-- u1 -> c01 mesero, u5 -> c05 cocina. Sesión f01 con tres ítems listos y uno nuevo.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('b2000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-b2@example.invalid', false),
  ('b2000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-b2@example.invalid', false);
insert into public.organizations(id, name) values ('b2000000-0000-0000-0000-000000000a01', 'Org b2');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000a01', 'Local b2', 'local-b2', 'DI3200');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', 'b2000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('b2000000-0000-0000-0000-000000000c01', 'b2000000-0000-0000-0000-000000000b01', 'Mesero', '93200001', 'pin', 'b2000000-0000-0000-0000-000000000001'),
  ('b2000000-0000-0000-0000-000000000c05', 'b2000000-0000-0000-0000-000000000b01', 'Cocina', '93200005', 'pin', 'b2000000-0000-0000-0000-000000000005');
insert into public.staff_roles(local_id, staff_id, role) values
  ('b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000c01', 'mesero'),
  ('b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000c05', 'cocina');
insert into public.tables(id, local_id, number, active) values
  ('b2000000-0000-0000-0000-000000000e01', 'b2000000-0000-0000-0000-000000000b01', 1, true);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('b2000000-0000-0000-0000-000000000f01', 'b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000e01', 'open', 'qr', 'b2000000-0000-0000-0000-000000000c01');
insert into public.categories(id, local_id, name, position, active) values
  ('b2000000-0000-0000-0000-000000001001', 'b2000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('b2000000-0000-0000-0000-00000000d001', 'b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, sent_at) values
  ('b2000000-0000-0000-0000-000000000d01', 'b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000f01', 'mesero', 'sent', 'b2000000-0000-0000-0000-000000000ee1', now());
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state, ready_at) values
  ('b2000000-0000-0000-0000-000000000101', 'b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000f01', 'b2000000-0000-0000-0000-000000000d01', 'b2000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'listo', now()),
  ('b2000000-0000-0000-0000-000000000102', 'b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000f01', 'b2000000-0000-0000-0000-000000000d01', 'b2000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'listo', now()),
  ('b2000000-0000-0000-0000-000000000103', 'b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000f01', 'b2000000-0000-0000-0000-000000000d01', 'b2000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'listo', now()),
  ('b2000000-0000-0000-0000-000000000104', 'b2000000-0000-0000-0000-000000000b01', 'b2000000-0000-0000-0000-000000000f01', 'b2000000-0000-0000-0000-000000000d01', 'b2000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1000, '{}', 'nuevo', null);

create temp table ids as select array[
  'b2000000-0000-0000-0000-000000000101', 'b2000000-0000-0000-0000-000000000102',
  'b2000000-0000-0000-0000-000000000103', 'b2000000-0000-0000-0000-000000000104']::uuid[] as a;
grant select on ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"b2000000-0000-0000-0000-000000000005","role":"authenticated"}';
select throws_ok($$select public.deliver_items((select a from ids))$$, 'P0001', 'forbidden', 'the kitchen cannot deliver in bulk');
set local request.jwt.claims = '{"sub":"b2000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.deliver_items('{}'::uuid[])$$, 'P0001', 'invalid_state', 'an empty list is rejected');
select is(public.deliver_items((select a from ids)) ->> 'delivered', '3', 'the waiter delivers every ready item at once');
select is(public.deliver_items((select a from ids)) ->> 'delivered', '0', 'repeating is a no-op');
reset role;
select is((select array_agg(state order by id) from public.order_items where session_id = 'b2000000-0000-0000-0000-000000000f01'),
  array['entregado', 'entregado', 'entregado', 'nuevo'], 'only ready items are delivered; the new one stays in the kitchen');
select is((select count(*)::int from public.audit_log where action = 'deliver_item' and local_id = 'b2000000-0000-0000-0000-000000000b01'), 3,
  'each delivery is audited');
select ok(not has_function_privilege('anon', 'public.deliver_items(uuid[])', 'execute'), 'anon cannot deliver in bulk');

select * from finish();
rollback;
