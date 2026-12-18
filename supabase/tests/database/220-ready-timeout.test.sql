begin;
select plan(23);

-- Umbral del local: 10 min. c01 mesero asignado a la mesa 7 y en turno; c02 mesero en turno;
-- c03 mesero asignado a la mesa 8 con turno cerrado; c04 cocina en turno; c05 mesero inactivo en turno; c06 mesero sin turno;
-- c07 encargado (no se le avisa porque hay meseros en turno).
-- b02 sin meseros que califiquen: c11 y c14 encargados, c12 mesero asignado inactivo en turno, c13 encargado inactivo.
-- b03 sin meseros ni encargados.
insert into public.organizations(id, name) values ('9e000000-0000-0000-0000-000000000a01', 'Org 9e');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode, order_mode, ready_timeout_min) values
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000a01', 'Local 9e', 'local-9e', 'RT3300', 'automatica', 'directo', 10),
  ('9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000a01', 'Local 9e encargados', 'local-9e2', 'RT3301', 'automatica', 'directo', 10),
  ('9e000000-0000-0000-0000-000000000b03', '9e000000-0000-0000-0000-000000000a01', 'Local 9e vacio', 'local-9e3', 'RT3302', 'automatica', 'directo', 10);
insert into public.staff(id, local_id, name, phone, login_kind, active) values
  ('9e000000-0000-0000-0000-000000000c01', '9e000000-0000-0000-0000-000000000b01', 'Mesero asignado', '93300001', 'pin', true),
  ('9e000000-0000-0000-0000-000000000c02', '9e000000-0000-0000-0000-000000000b01', 'Mesero turno', '93300002', 'pin', true),
  ('9e000000-0000-0000-0000-000000000c03', '9e000000-0000-0000-0000-000000000b01', 'Mesero fuera', '93300003', 'pin', true),
  ('9e000000-0000-0000-0000-000000000c04', '9e000000-0000-0000-0000-000000000b01', 'Cocina', '93300004', 'pin', true),
  ('9e000000-0000-0000-0000-000000000c05', '9e000000-0000-0000-0000-000000000b01', 'Mesero inactivo', '93300005', 'pin', false),
  ('9e000000-0000-0000-0000-000000000c06', '9e000000-0000-0000-0000-000000000b01', 'Mesero sin turno', '93300006', 'pin', true),
  ('9e000000-0000-0000-0000-000000000c07', '9e000000-0000-0000-0000-000000000b01', 'Encargado', '93300007', 'pin', true),
  ('9e000000-0000-0000-0000-000000000c11', '9e000000-0000-0000-0000-000000000b02', 'Encargado 1', '93300011', 'pin', true),
  ('9e000000-0000-0000-0000-000000000c12', '9e000000-0000-0000-0000-000000000b02', 'Mesero inactivo', '93300012', 'pin', false),
  ('9e000000-0000-0000-0000-000000000c13', '9e000000-0000-0000-0000-000000000b02', 'Encargado inactivo', '93300013', 'pin', false),
  ('9e000000-0000-0000-0000-000000000c14', '9e000000-0000-0000-0000-000000000b02', 'Encargado 2', '93300014', 'pin', true);
insert into public.staff_roles(local_id, staff_id, role) values
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c01', 'mesero'),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c02', 'mesero'),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c03', 'mesero'),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c04', 'cocina'),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c05', 'mesero'),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c06', 'mesero'),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c07', 'encargado'),
  ('9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000c11', 'encargado'),
  ('9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000c12', 'mesero'),
  ('9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000c13', 'encargado'),
  ('9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000c14', 'encargado');
insert into public.shifts(local_id, staff_id, started_at, ended_at) values
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c01', now() - interval '2 hours', null),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c02', now() - interval '2 hours', null),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c03', now() - interval '2 hours', now() - interval '1 hour'),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c04', now() - interval '2 hours', null),
  ('9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000c05', now() - interval '2 hours', null),
  ('9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000c12', now() - interval '2 hours', null);
insert into public.tables(id, local_id, number) values
  ('9e000000-0000-0000-0000-000000000e01', '9e000000-0000-0000-0000-000000000b01', 7),
  ('9e000000-0000-0000-0000-000000000e02', '9e000000-0000-0000-0000-000000000b01', 8),
  ('9e000000-0000-0000-0000-000000000e03', '9e000000-0000-0000-0000-000000000b02', 1),
  ('9e000000-0000-0000-0000-000000000e04', '9e000000-0000-0000-0000-000000000b03', 2);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('9e000000-0000-0000-0000-000000000f01', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000e01', 'open', 'qr', '9e000000-0000-0000-0000-000000000c01'),
  ('9e000000-0000-0000-0000-000000000f02', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000e02', 'open', 'qr', '9e000000-0000-0000-0000-000000000c03'),
  ('9e000000-0000-0000-0000-000000000f03', '9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000e03', 'open', 'qr', '9e000000-0000-0000-0000-000000000c12'),
  ('9e000000-0000-0000-0000-000000000f04', '9e000000-0000-0000-0000-000000000b03', '9e000000-0000-0000-0000-000000000e04', 'open', 'qr', null);
insert into public.categories(id, local_id, name, position, active) values
  ('9e000000-0000-0000-0000-000000001001', '9e000000-0000-0000-0000-000000000b01', 'Platos', 1, true),
  ('9e000000-0000-0000-0000-000000001002', '9e000000-0000-0000-0000-000000000b02', 'Platos', 1, true),
  ('9e000000-0000-0000-0000-000000001003', '9e000000-0000-0000-0000-000000000b03', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, available, position, active) values
  ('9e000000-0000-0000-0000-00000000a001', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000001001', 'Plato', true, 1, true),
  ('9e000000-0000-0000-0000-00000000a002', '9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000001002', 'Plato', true, 1, true),
  ('9e000000-0000-0000-0000-00000000a003', '9e000000-0000-0000-0000-000000000b03', '9e000000-0000-0000-0000-000000001003', 'Plato', true, 1, true);
insert into public.orders(id, local_id, session_id, source, status, idempotency_key, sent_at) values
  ('9e000000-0000-0000-0000-000000000d01', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f01', 'qr', 'sent', '9e000000-0000-0000-0000-00000000ee01', now()),
  ('9e000000-0000-0000-0000-000000000d02', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f02', 'qr', 'sent', '9e000000-0000-0000-0000-00000000ee02', now()),
  ('9e000000-0000-0000-0000-000000000d03', '9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000f03', 'qr', 'sent', '9e000000-0000-0000-0000-00000000ee03', now()),
  ('9e000000-0000-0000-0000-000000000d04', '9e000000-0000-0000-0000-000000000b03', '9e000000-0000-0000-0000-000000000f04', 'qr', 'sent', '9e000000-0000-0000-0000-00000000ee04', now());
-- Sopa dentro del umbral; Lomo vencido sin aviso; Pique entregado con ready_at viejo; Silpancho avisado hace 5 min;
-- Charque avisado hace 11 min; Majadito vencido en la mesa 8 (asignado fuera de turno);
-- Sajta vencido en b02; Fricase vencido en b03.
insert into public.order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients, extras, unit_price_cents, allergens, state, ready_at, ready_overdue, last_reminded_at) values
  ('9e000000-0000-0000-0000-000000001101', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f01', '9e000000-0000-0000-0000-000000000d01', '9e000000-0000-0000-0000-00000000a001', 'Sopa', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'listo', now() - interval '7 minutes', false, null),
  ('9e000000-0000-0000-0000-000000001102', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f01', '9e000000-0000-0000-0000-000000000d01', '9e000000-0000-0000-0000-00000000a001', 'Lomo', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'listo', now() - interval '15 minutes', false, null),
  ('9e000000-0000-0000-0000-000000001103', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f01', '9e000000-0000-0000-0000-000000000d01', '9e000000-0000-0000-0000-00000000a001', 'Pique', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'entregado', now() - interval '15 minutes', false, null),
  ('9e000000-0000-0000-0000-000000001104', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f01', '9e000000-0000-0000-0000-000000000d01', '9e000000-0000-0000-0000-00000000a001', 'Silpancho', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'listo', now() - interval '30 minutes', true, now() - interval '5 minutes'),
  ('9e000000-0000-0000-0000-000000001105', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f01', '9e000000-0000-0000-0000-000000000d01', '9e000000-0000-0000-0000-00000000a001', 'Charque', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'listo', now() - interval '30 minutes', true, now() - interval '11 minutes'),
  ('9e000000-0000-0000-0000-000000001106', '9e000000-0000-0000-0000-000000000b01', '9e000000-0000-0000-0000-000000000f02', '9e000000-0000-0000-0000-000000000d02', '9e000000-0000-0000-0000-00000000a001', 'Majadito', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'listo', now() - interval '15 minutes', false, null),
  ('9e000000-0000-0000-0000-000000001107', '9e000000-0000-0000-0000-000000000b02', '9e000000-0000-0000-0000-000000000f03', '9e000000-0000-0000-0000-000000000d03', '9e000000-0000-0000-0000-00000000a002', 'Sajta', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'listo', now() - interval '15 minutes', false, null),
  ('9e000000-0000-0000-0000-000000001108', '9e000000-0000-0000-0000-000000000b03', '9e000000-0000-0000-0000-000000000f04', '9e000000-0000-0000-0000-000000000d04', '9e000000-0000-0000-0000-00000000a003', 'Fricase', 'Unica', '{}'::text[], '[]'::jsonb, 1000, '{}'::text[], 'listo', now() - interval '15 minutes', false, null);

-- Instalación: cron cada minuto y función cerrada a los roles de la API.
select is((select count(*)::int from cron.job where jobname = 'sirvo-ready-timeout'
  and schedule = '* * * * *' and command = 'select private.job_ready_timeout()'), 1, 'DoD: the cron job runs every minute');
select is(has_function_privilege('authenticated', 'private.job_ready_timeout()', 'execute'), false, 'authenticated cannot run the job');
select is(has_function_privilege('anon', 'private.job_ready_timeout()', 'execute'), false, 'anon cannot run the job');

select private.job_ready_timeout();

-- CA-01 / QA-01: dentro del umbral del local (10 min, no el default de 5) no cambia ni avisa.
select is((select ready_overdue::text || ':' || (last_reminded_at is null)::text from public.order_items where id = '9e000000-0000-0000-0000-000000001101'),
  'false:true', 'QA-01: an item within the threshold is unchanged');
select is((select count(*)::int from public.notifications where title like '%Sopa%'), 0, 'QA-01: an item within the threshold is not notified');

-- CA-02 / QA-02: vencido marca, sella y avisa a asignado + meseros en turno sin duplicar.
select is((select ready_overdue::text || ':' || (last_reminded_at = now())::text from public.order_items where id = '9e000000-0000-0000-0000-000000001102'),
  'true:true', 'QA-02: an overdue item gets ready_overdue and last_reminded_at');
select is((select array_agg(staff_id order by staff_id) from public.notifications where title = 'Mesa 7: Lomo espera retiro'),
  array['9e000000-0000-0000-0000-000000000c01', '9e000000-0000-0000-0000-000000000c02']::uuid[],
  'QA-02: the assigned waiter on shift is notified once, plus the other waiter on shift');
select is((select array_agg(staff_id order by staff_id) from public.notifications where title = 'Mesa 8: Majadito espera retiro'),
  array['9e000000-0000-0000-0000-000000000c01', '9e000000-0000-0000-0000-000000000c02']::uuid[],
  'RN-03: an assigned waiter off shift is not notified; the waiters on shift are');
select is((select count(*)::int from public.notifications where staff_id in
  ('9e000000-0000-0000-0000-000000000c03'::uuid, '9e000000-0000-0000-0000-000000000c04'::uuid, '9e000000-0000-0000-0000-000000000c05'::uuid, '9e000000-0000-0000-0000-000000000c06'::uuid)), 0,
  'RN-03: off-shift, kitchen, inactive and shiftless waiters are not notified');
select is((select count(*)::int from public.notifications where staff_id = '9e000000-0000-0000-0000-000000000c07'), 0,
  'RN-03: no fallback to the encargado when a waiter on shift qualifies');
select is((select count(*)::int from public.notifications where local_id = '9e000000-0000-0000-0000-000000000b01'
  and kind = 'retiro_vencido' and url in ('/mesero?sesion=9e000000-0000-0000-0000-000000000f01', '/mesero?sesion=9e000000-0000-0000-0000-000000000f02')
  and body = 'Lleva más de 10 min listo. Retíralo en cocina.'), 6,
  'QA-02: six retiro_vencido notifications open the table session they come from');

-- RN-03: sin meseros que califiquen (el asignado está inactivo) avisa a los encargados activos; sin encargados, a nadie.
select is((select array_agg(staff_id order by staff_id) from public.notifications where title = 'Mesa 1: Sajta espera retiro'),
  array['9e000000-0000-0000-0000-000000000c11', '9e000000-0000-0000-0000-000000000c14']::uuid[],
  'RN-03: with no waiter on shift, the active encargados are notified once each');
select is((select ready_overdue::text from public.order_items where id = '9e000000-0000-0000-0000-000000001108'), 'true',
  'RN-03: with nobody to notify the item is still marked overdue');
select is((select count(*)::int from public.notifications where local_id = '9e000000-0000-0000-0000-000000000b03'), 0,
  'RN-03: with no waiter nor encargado nobody is notified');

-- RN-01: lo que no está en listo se ignora aunque ready_at sea viejo.
select is((select ready_overdue::text || ':' || (last_reminded_at is null)::text from public.order_items where id = '9e000000-0000-0000-0000-000000001103'),
  'false:true', 'RN-01: a non-listo item is ignored');
select is((select count(*)::int from public.notifications where title like '%Pique%'), 0, 'RN-01: a non-listo item is not notified');

-- CA-03 / QA-03: aviso reciente se suprime; aviso de hace más de un intervalo se repite.
select is((select (last_reminded_at = now() - interval '5 minutes')::text from public.order_items where id = '9e000000-0000-0000-0000-000000001104'),
  'true', 'QA-03: a recent reminder keeps its timestamp');
select is((select count(*)::int from public.notifications where title like '%Silpancho%'), 0, 'QA-03: a recent reminder is suppressed');
select is((select (last_reminded_at = now())::text from public.order_items where id = '9e000000-0000-0000-0000-000000001105'),
  'true', 'QA-03: an old reminder is refreshed');
select is((select count(*)::int from public.notifications where title = 'Mesa 7: Charque espera retiro'), 2, 'QA-03: an old reminder is sent again');

-- Otra corrida en el mismo intervalo no duplica; al pasar otro intervalo se reavisa.
select private.job_ready_timeout();
select is((select count(*)::int from public.notifications where local_id = '9e000000-0000-0000-0000-000000000b01'), 6,
  'CA-03: a second run within the interval sends nothing');
update public.order_items set last_reminded_at = now() - interval '11 minutes' where id = '9e000000-0000-0000-0000-000000001102';
select private.job_ready_timeout();
select is((select count(*)::int from public.notifications where title = 'Mesa 7: Lomo espera retiro'), 4, 'CA-03: the next interval sends the next reminder');
select is((select count(*)::int from public.notifications where local_id = '9e000000-0000-0000-0000-000000000b01'), 8,
  'CA-03: only the item past another interval is reminded');

select * from finish();
rollback;
