begin;
select plan(12);

-- Local b01: u1 -> c01, u2 -> c02, u3 -> c03, u4 -> c04 (todos meseros). u9 no es personal.
-- Turnos abiertos desde hace 1 h: c01, c02 y c03. c01 tuvo además un turno anterior ya cerrado. c04 no está en turno.
insert into auth.users (id, aud, role, email) values
  ('a8000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a8@example.invalid'),
  ('a8000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a8@example.invalid'),
  ('a8000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-a8@example.invalid'),
  ('a8000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-a8@example.invalid'),
  ('a8000000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'u9-a8@example.invalid');
insert into public.organizations(id, name) values ('a8000000-0000-0000-0000-000000000a01', 'Org a8');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000a01', 'Local a8', 'local-a8', 'HS8000');
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('a8000000-0000-0000-0000-000000000c01', 'a8000000-0000-0000-0000-000000000b01', 'Mesero 1', '98000001', 'pin', 'a8000000-0000-0000-0000-000000000001'),
  ('a8000000-0000-0000-0000-000000000c02', 'a8000000-0000-0000-0000-000000000b01', 'Mesero 2', '98000002', 'pin', 'a8000000-0000-0000-0000-000000000002'),
  ('a8000000-0000-0000-0000-000000000c03', 'a8000000-0000-0000-0000-000000000b01', 'Mesero 3', '98000003', 'pin', 'a8000000-0000-0000-0000-000000000003'),
  ('a8000000-0000-0000-0000-000000000c04', 'a8000000-0000-0000-0000-000000000b01', 'Mesero 4', '98000004', 'pin', 'a8000000-0000-0000-0000-000000000004');
insert into public.staff_roles(local_id, staff_id, role) values
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c01', 'mesero'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c02', 'mesero'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c03', 'mesero'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c04', 'mesero');
insert into public.shifts(local_id, staff_id, started_at, ended_at) values
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c01', now() - interval '1 day', now() - interval '20 hours'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c01', now() - interval '1 hour', null),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c02', now() - interval '1 hour', null),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000c03', now() - interval '1 hour', null);
insert into public.tables(id, local_id, number) values
  ('a8000000-0000-0000-0000-000000000e01', 'a8000000-0000-0000-0000-000000000b01', 1),
  ('a8000000-0000-0000-0000-000000000e02', 'a8000000-0000-0000-0000-000000000b01', 2),
  ('a8000000-0000-0000-0000-000000000e03', 'a8000000-0000-0000-0000-000000000b01', 3),
  ('a8000000-0000-0000-0000-000000000e04', 'a8000000-0000-0000-0000-000000000b01', 4),
  ('a8000000-0000-0000-0000-000000000e05', 'a8000000-0000-0000-0000-000000000b01', 5),
  ('a8000000-0000-0000-0000-000000000e06', 'a8000000-0000-0000-0000-000000000b01', 6);
-- f01 y f02 cerradas de c01 en este turno; f03 abierta de c01; f04 cerrada de c01 en el turno anterior;
-- f05 cerrada de c02 en su turno; f06 cerrada de c04, que no tiene turno abierto.
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id, opened_at, closed_at) values
  ('a8000000-0000-0000-0000-000000000f01', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000e01', 'closed', 'qr', 'a8000000-0000-0000-0000-000000000c01', now() - interval '2 days', now() - interval '30 minutes'),
  ('a8000000-0000-0000-0000-000000000f02', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000e02', 'closed', 'qr', 'a8000000-0000-0000-0000-000000000c01', now() - interval '2 days', now() - interval '10 minutes'),
  ('a8000000-0000-0000-0000-000000000f03', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000e03', 'open', 'qr', 'a8000000-0000-0000-0000-000000000c01', now() - interval '2 days', null),
  ('a8000000-0000-0000-0000-000000000f04', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000e04', 'closed', 'qr', 'a8000000-0000-0000-0000-000000000c01', now() - interval '2 days', now() - interval '21 hours'),
  ('a8000000-0000-0000-0000-000000000f05', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000e05', 'closed', 'qr', 'a8000000-0000-0000-0000-000000000c02', now() - interval '2 days', now() - interval '15 minutes'),
  ('a8000000-0000-0000-0000-000000000f06', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000e06', 'closed', 'qr', 'a8000000-0000-0000-0000-000000000c04', now() - interval '2 days', now() - interval '5 minutes');
insert into public.categories(id, local_id, name, position, active) values
  ('a8000000-0000-0000-0000-000000001001', 'a8000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('a8000000-0000-0000-0000-00000000d001', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000001001', 'Sopa', true, 1, true);
insert into public.orders(id, local_id, session_id, device_uid, source, status, idempotency_key, sent_at) values
  ('a8000000-0000-0000-0000-000000000d01', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f01', null, 'mesero', 'sent', 'a8000000-0000-0000-0000-000000000ed1', now()),
  ('a8000000-0000-0000-0000-000000000d02', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f02', null, 'mesero', 'sent', 'a8000000-0000-0000-0000-000000000ed2', now());
-- f01: 3000 + 2000 entregados y 700 anulado (total 5000). f02: 1500 entregado y 1500 anulado (total 1500).
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('a8000000-0000-0000-0000-000000000101', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f01', 'a8000000-0000-0000-0000-000000000d01', 'a8000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 3000, '{}', 'entregado'),
  ('a8000000-0000-0000-0000-000000000102', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f01', 'a8000000-0000-0000-0000-000000000d01', 'a8000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 2000, '{}', 'entregado'),
  ('a8000000-0000-0000-0000-000000000103', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f01', 'a8000000-0000-0000-0000-000000000d01', 'a8000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 700, '{}', 'anulado'),
  ('a8000000-0000-0000-0000-000000000201', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f02', 'a8000000-0000-0000-0000-000000000d02', 'a8000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1500, '{}', 'entregado'),
  ('a8000000-0000-0000-0000-000000000202', 'a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f02', 'a8000000-0000-0000-0000-000000000d02', 'a8000000-0000-0000-0000-00000000d001', 'Sopa', 'Unica', '{}', '[]', 1500, '{}', 'anulado');
-- f01: efectivo 2000 + QR 3000. f02: efectivo 3000 y devolución en efectivo de 1500 por el ítem anulado (neto 1500).
insert into public.payments(local_id, session_id, kind, method, amount_cents, order_item_id, reason, staff_id, idempotency_key) values
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f01', 'payment', 'efectivo', 2000, null, null, 'a8000000-0000-0000-0000-000000000c01', 'a8000000-0000-0000-0000-000000000ee1'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f01', 'payment', 'qr', 3000, null, null, 'a8000000-0000-0000-0000-000000000c01', 'a8000000-0000-0000-0000-000000000ee2'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f02', 'payment', 'efectivo', 3000, null, null, 'a8000000-0000-0000-0000-000000000c01', 'a8000000-0000-0000-0000-000000000ee3'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f02', 'refund', 'efectivo', 1500, 'a8000000-0000-0000-0000-000000000202', 'Plato anulado', 'a8000000-0000-0000-0000-000000000c01', 'a8000000-0000-0000-0000-000000000ee4'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f04', 'payment', 'qr', 100, null, null, 'a8000000-0000-0000-0000-000000000c01', 'a8000000-0000-0000-0000-000000000ee5'),
  ('a8000000-0000-0000-0000-000000000b01', 'a8000000-0000-0000-0000-000000000f05', 'payment', 'efectivo', 900, null, null, 'a8000000-0000-0000-0000-000000000c02', 'a8000000-0000-0000-0000-000000000ee6');

-- Instalación (3).
select ok(has_function_privilege('authenticated', 'public.shift_history()', 'execute'), 'authenticated can read the shift history');
select is(has_function_privilege('anon', 'public.shift_history()', 'execute'), false, 'anon cannot read the shift history');
select ok(pg_get_function_result('public.shift_history()'::regprocedure) !~* '(tip|propina)', 'RN-02: the history has no tip metric');

-- CA-01 / QA-01 (2): dos cierres con efectivo y QR, netos de devoluciones; el más reciente primero.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select string_agg(table_number || ':' || total_cents || ':' || efectivo_cents || ':' || qr_cents, ',' order by closed_at desc)
  from public.shift_history()), '2:1500:1500:0,1:5000:2000:3000', 'QA-01: table, total and payments by method are correct');
select is((select closed_at from public.shift_history() where table_number = 1), now() - interval '30 minutes',
  'CA-01: each row carries its closing time');

-- CA-02 / QA-02 (4): abiertas, de otro turno o de otro mesero no aparecen.
select is((select count(*)::int from public.shift_history() where session_id = 'a8000000-0000-0000-0000-000000000f03'), 0,
  'QA-02: an open session is excluded');
select is((select count(*)::int from public.shift_history() where session_id = 'a8000000-0000-0000-0000-000000000f04'), 0,
  'QA-02: a session closed in a previous shift is excluded');
select is((select count(*)::int from public.shift_history() where session_id in
  ('a8000000-0000-0000-0000-000000000f05', 'a8000000-0000-0000-0000-000000000f06')), 0, 'QA-02: sessions of other waiters are excluded');
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select string_agg(table_number || ':' || efectivo_cents, ',') from public.shift_history()), '5:900',
  'QA-02: the other waiter sees only their own closure');

-- CA-03 / QA-03 (3): turno sin cierres, sin turno abierto y quien no es personal.
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.shift_history()), 0, 'QA-03: a shift without closures returns no rows');
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.shift_history()), 0, 'RN-01: without an open shift the history is empty');
set local request.jwt.claims = '{"sub":"a8000000-0000-0000-0000-000000000009","role":"authenticated"}';
select throws_ok($$select * from public.shift_history()$$, 'P0001', 'forbidden', 'a user who is not staff cannot read a history');
reset role;

select * from finish();
rollback;
