begin;
select plan(9);

-- u1 cocina, u2 mesero, u3 cocina de otro local.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('9d000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-9d@example.invalid', false),
  ('9d000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-9d@example.invalid', false),
  ('9d000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-9d@example.invalid', false);
insert into public.organizations(id, name) values ('9d000000-0000-0000-0000-000000000a01', 'Org 9d');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode, order_mode) values
  ('9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000a01', 'Local 9d', 'local-9d', 'KD2600', 'automatica', 'directo'),
  ('9d000000-0000-0000-0000-000000000b02', '9d000000-0000-0000-0000-000000000a01', 'Local 9d otro', 'local-9do', 'KD2601', 'automatica', 'directo');
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind) values
  ('9d000000-0000-0000-0000-000000000c01', '9d000000-0000-0000-0000-000000000b01', 'Cocina', '92600001', '9d000000-0000-0000-0000-000000000001', 'pin'),
  ('9d000000-0000-0000-0000-000000000c02', '9d000000-0000-0000-0000-000000000b01', 'Mesero', '92600002', '9d000000-0000-0000-0000-000000000002', 'pin'),
  ('9d000000-0000-0000-0000-000000000c03', '9d000000-0000-0000-0000-000000000b02', 'Cocina otro', '92600003', '9d000000-0000-0000-0000-000000000003', 'pin');
insert into public.staff_roles(local_id, staff_id, role) values
  ('9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000c01', 'cocina'),
  ('9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000c02', 'mesero'),
  ('9d000000-0000-0000-0000-000000000b02', '9d000000-0000-0000-0000-000000000c03', 'cocina');
insert into public.tables(id, local_id, number) values
  ('9d000000-0000-0000-0000-000000000e01', '9d000000-0000-0000-0000-000000000b01', 7);
insert into public.table_sessions(id, local_id, table_id, status, opened_via) values
  ('9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000e01', 'open', 'qr');
insert into public.categories(id, local_id, name, position, active) values
  ('9d000000-0000-0000-0000-000000001001', '9d000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('9d000000-0000-0000-0000-00000000a001', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000001001', 'Lomo', true, 1, true);
-- d01 enviado; d02 por confirmar.
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, sent_at) values
  ('9d000000-0000-0000-0000-000000000d01', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', 'qr', 'sent', '9d000000-0000-0000-0000-00000000ee01', now()),
  ('9d000000-0000-0000-0000-000000000d02', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', 'qr', 'pending_confirmation', '9d000000-0000-0000-0000-00000000ee02', null);
-- i1-i3 activos; i4 entregado; i5 rechazado; i6 sin confirmar; i7 del día operativo anterior, pero la mesa sigue abierta (330).
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, allergy_note, state, created_at) values
  ('9d000000-0000-0000-0000-000000001101', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000d01', '9d000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{mani,gluten}'::text[], 'Celíaco', 'nuevo', now()),
  ('9d000000-0000-0000-0000-000000001102', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000d01', '9d000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], null, 'preparando', now()),
  ('9d000000-0000-0000-0000-000000001103', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000d01', '9d000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], null, 'listo', now()),
  ('9d000000-0000-0000-0000-000000001104', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000d01', '9d000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], null, 'entregado', now()),
  ('9d000000-0000-0000-0000-000000001105', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000d01', '9d000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], null, 'rechazado', now()),
  ('9d000000-0000-0000-0000-000000001106', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000d02', '9d000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], null, 'nuevo', now()),
  ('9d000000-0000-0000-0000-000000001107', '9d000000-0000-0000-0000-000000000b01', '9d000000-0000-0000-0000-000000000f01', '9d000000-0000-0000-0000-000000000d01', '9d000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], null, 'nuevo',
    private.business_day_start('9d000000-0000-0000-0000-000000000b01') - interval '1 minute');

set local role authenticated;
set local request.jwt.claims = '{"sub":"9d000000-0000-0000-0000-000000000001","role":"authenticated"}';
create temp table k as select * from public.kds_items('9d000000-0000-0000-0000-000000000b01');
reset role;

-- CA-01 / QA-01
select is((select string_agg(right(id::text, 4) || ':' || state, ',' order by id) from k),
  '1101:nuevo,1102:preparando,1103:listo,1107:nuevo', 'QA-01: only active items of sent orders, earlier days included while the table is open');
select is((select table_number from k where id = '9d000000-0000-0000-0000-000000001101'), 7, 'CA-01: rows carry the table number');
select ok((select order_at is not null from k where id = '9d000000-0000-0000-0000-000000001101'), 'CA-01: rows carry the order time');
select is((select allergens from k where id = '9d000000-0000-0000-0000-000000001101'), array['Gluten', 'Maní'], 'CA-03: allergens come as readable names');
select is((select allergy_note from k where id = '9d000000-0000-0000-0000-000000001101'), 'Celíaco', 'CA-03: allergy note is returned');

-- Roles y locales ajenos; sin identidad; anon.
set local role authenticated;
set local request.jwt.claims = '{"sub":"9d000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select * from public.kds_items('9d000000-0000-0000-0000-000000000b01')$$, 'P0001', 'forbidden', 'mesero cannot read the KDS');
set local request.jwt.claims = '{"sub":"9d000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select * from public.kds_items('9d000000-0000-0000-0000-000000000b01')$$, 'P0001', 'forbidden', 'kitchen of another local is rejected');
set local request.jwt.claims = '{}';
select throws_ok($$select * from public.kds_items('9d000000-0000-0000-0000-000000000b01')$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local role anon;
select throws_ok($$select * from public.kds_items('9d000000-0000-0000-0000-000000000b01')$$, '42501', null, 'the anon role cannot execute kds_items');
reset role;

select * from finish();
rollback;
