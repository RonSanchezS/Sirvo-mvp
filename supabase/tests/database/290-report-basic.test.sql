begin;
select plan(14);

-- Local b01 (America/La_Paz, cierre 04:00): u1 -> c01 dueño, u2 -> c02 encargado, u3 -> c03 mesero.
insert into auth.users (id, aud, role, email) values
  ('a9000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a9@example.invalid'),
  ('a9000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a9@example.invalid'),
  ('a9000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-a9@example.invalid');
insert into public.organizations(id, name) values ('a9000000-0000-0000-0000-000000000a01', 'Org a9');
insert into public.locals(id, org_id, name, slug, staff_code, timezone, day_close_time) values
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000a01', 'Local a9', 'local-a9', 'RB9000', 'America/La_Paz', '04:00');
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('a9000000-0000-0000-0000-000000000c01', 'a9000000-0000-0000-0000-000000000b01', 'Dueña', '99000001', 'email', 'a9000000-0000-0000-0000-000000000001'),
  ('a9000000-0000-0000-0000-000000000c02', 'a9000000-0000-0000-0000-000000000b01', 'Encargado', '99000002', 'pin', 'a9000000-0000-0000-0000-000000000002'),
  ('a9000000-0000-0000-0000-000000000c03', 'a9000000-0000-0000-0000-000000000b01', 'Mesero', '99000003', 'pin', 'a9000000-0000-0000-0000-000000000003');
insert into public.staff_roles(local_id, staff_id, role) values
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000c01', 'dueno'),
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000c02', 'encargado'),
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000c03', 'mesero');
insert into public.tables(id, local_id, number) values
  ('a9000000-0000-0000-0000-000000000e01', 'a9000000-0000-0000-0000-000000000b01', 1);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, opened_at, closed_at) values
  ('a9000000-0000-0000-0000-000000000f01', 'a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000e01', 'closed', 'qr',
   '2026-11-10 11:00-04', '2026-11-11 05:00-04');
insert into public.categories(id, local_id, name, position, active) values
  ('a9000000-0000-0000-0000-000000001001', 'a9000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
-- 11 platos: "Plato kk" con id ...d0kk.
insert into public.dishes(id, local_id, category_id, name, available, position, active)
select ('a9000000-0000-0000-0000-00000000d0' || lpad(k::text, 2, '0'))::uuid, 'a9000000-0000-0000-0000-000000000b01'::uuid,
  'a9000000-0000-0000-0000-000000001001'::uuid, 'Plato ' || lpad(k::text, 2, '0'), true, k, true
from generate_series(1, 11) k;

-- d01 sent 2026-11-10 12:00; d02 sent el mismo día con solo un ítem anulado; d03 sent 03:59:59 del 11 (día operativo 10);
-- d04 sent 04:00:00 del 11 (día operativo 11); d05 pending_confirmation (no cuenta).
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, created_at, sent_at) values
  ('a9000000-0000-0000-0000-000000000d01', 'a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'qr', 'sent', 'a9000000-0000-0000-0000-000000000ed1', '2026-11-10 12:00-04', '2026-11-10 12:00-04'),
  ('a9000000-0000-0000-0000-000000000d02', 'a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'qr', 'sent', 'a9000000-0000-0000-0000-000000000ed2', '2026-11-10 13:00-04', '2026-11-10 13:00-04'),
  ('a9000000-0000-0000-0000-000000000d03', 'a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'qr', 'sent', 'a9000000-0000-0000-0000-000000000ed3', '2026-11-11 03:59:59-04', '2026-11-11 03:59:59-04'),
  ('a9000000-0000-0000-0000-000000000d04', 'a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'qr', 'sent', 'a9000000-0000-0000-0000-000000000ed4', '2026-11-11 04:00:00-04', '2026-11-11 04:00:00-04'),
  ('a9000000-0000-0000-0000-000000000d05', 'a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'qr', 'pending_confirmation', 'a9000000-0000-0000-0000-000000000ed5', '2026-11-10 14:00-04', null);

-- d01: el plato k tiene k unidades a (k*100 + 5) centavos: 66 ítems, 50930 centavos. Más un anulado y un rechazado.
insert into public.order_items(local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state, created_at)
select 'a9000000-0000-0000-0000-000000000b01'::uuid, 'a9000000-0000-0000-0000-000000000f01'::uuid, 'a9000000-0000-0000-0000-000000000d01'::uuid,
  ('a9000000-0000-0000-0000-00000000d0' || lpad(k::text, 2, '0'))::uuid, 'Plato ' || lpad(k::text, 2, '0'), 'Unica', '{}'::text[], '[]'::jsonb,
  k * 100 + 5, '{}'::text[], 'entregado', '2026-11-10 12:00-04'::timestamptz
from generate_series(1, 11) k, generate_series(1, k);
insert into public.order_items(local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'a9000000-0000-0000-0000-000000000d01', 'a9000000-0000-0000-0000-00000000d001', 'Plato 01', 'Unica', '{}', '[]', 9999, '{}', 'rechazado'),
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'a9000000-0000-0000-0000-000000000d02', 'a9000000-0000-0000-0000-00000000d001', 'Plato 01', 'Unica', '{}', '[]', 9999, '{}', 'anulado'),
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'a9000000-0000-0000-0000-000000000d03', 'a9000000-0000-0000-0000-00000000d011', 'Plato 11', 'Unica', '{}', '[]', 500, '{}', 'entregado'),
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'a9000000-0000-0000-0000-000000000d04', 'a9000000-0000-0000-0000-00000000d011', 'Plato 11', 'Unica', '{}', '[]', 700, '{}', 'entregado'),
  ('a9000000-0000-0000-0000-000000000b01', 'a9000000-0000-0000-0000-000000000f01', 'a9000000-0000-0000-0000-000000000d05', 'a9000000-0000-0000-0000-00000000d001', 'Plato 01', 'Unica', '{}', '[]', 8888, '{}', 'nuevo');

-- Instalación (2).
select ok(has_function_privilege('authenticated', 'public.report_basic(uuid, date, date)', 'execute'), 'authenticated can call report_basic');
select is(has_function_privilege('anon', 'public.report_basic(uuid, date, date)', 'execute'), false, 'anon cannot call report_basic');

-- CA-01 / QA-01 (3): métricas exactas por día operativo y top de 10 platos (Plato 01 queda fuera).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-10', '2026-11-11') -> 'days',
  '[{"day":"2026-11-10","orders":3,"items":67,"total_cents":51430},{"day":"2026-11-11","orders":1,"items":1,"total_cents":700}]'::jsonb,
  'QA-01: orders, items and total per business day are exact (voided, rejected and pending excluded)');
select is(jsonb_array_length(public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-10', '2026-11-11') -> 'top'), 10,
  'QA-01: the top has at most 10 dishes');
select is((select string_agg(t ->> 'dish_name' || ':' || (t ->> 'qty'), ',' order by n)
  from jsonb_array_elements(public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-10', '2026-11-11') -> 'top')
    with ordinality as x(t, n)),
  'Plato 11:13,Plato 10:10,Plato 09:9,Plato 08:8,Plato 07:7,Plato 06:6,Plato 05:5,Plato 04:4,Plato 03:3,Plato 02:2',
  'QA-01: the top is ordered by quantity');

-- CA-04 / QA-04 (2): 03:59:59 cae en el día operativo anterior; 04:00:00 en el siguiente.
select is(public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-10', '2026-11-10') -> 'days',
  '[{"day":"2026-11-10","orders":3,"items":67,"total_cents":51430}]'::jsonb, 'QA-04: an order just before day_close_time stays in the previous business day');
select is(public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-11', '2026-11-11'),
  '{"days":[{"day":"2026-11-11","orders":1,"items":1,"total_cents":700}],"top":[{"dish_id":"a9000000-0000-0000-0000-00000000d011","dish_name":"Plato 11","qty":1}]}'::jsonb,
  'QA-04: an order at day_close_time belongs to the new business day');

-- CA-02 / QA-02 (1): rango sin pedidos sent, como encargado.
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is(public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-10-01', '2026-10-05'),
  '{"days":[],"top":[]}'::jsonb, 'QA-02: an empty range returns no rows and no error');

-- Rango inválido (3): inicio posterior al fin, más de 92 días; 92 días exactos sí.
select throws_ok($$select public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-11', '2026-11-10')$$,
  'P0001', 'invalid_range', 'p_from after p_to is rejected');
select throws_ok($$select public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-01-01', '2026-04-03')$$,
  'P0001', 'invalid_range', 'a range longer than 92 days is rejected');
select lives_ok($$select public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-01-01', '2026-04-02')$$,
  'a range of exactly 92 days is accepted');

-- CA-03 / QA-03 (3): mesero, otro local y sin sesión.
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-10', '2026-11-11')$$,
  'P0001', 'forbidden', 'QA-03: a waiter gets forbidden');
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.report_basic('a9000000-0000-0000-0000-000000000bff', '2026-11-10', '2026-11-11')$$,
  'P0001', 'forbidden', 'an owner cannot read another local');
set local request.jwt.claims = '{"role":"authenticated"}';
select throws_ok($$select public.report_basic('a9000000-0000-0000-0000-000000000b01', '2026-11-10', '2026-11-11')$$,
  'P0001', 'not_authenticated', 'without a session the report is rejected');
reset role;

select * from finish();
rollback;
