begin;
select plan(29);

-- Local b01: u1 -> c01 mesero, u2 -> c02 mesero, u3 -> c03 encargado, u4 -> c04 dueño, c05 mesero inactivo,
-- c06 cajero, c07 encargado sin usuario. Local b02: u6 -> c11 único dueño. u9 no es personal.
insert into auth.users (id, aud, role, email) values
  ('a4000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a4@example.invalid'),
  ('a4000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a4@example.invalid'),
  ('a4000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-a4@example.invalid'),
  ('a4000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-a4@example.invalid'),
  ('a4000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-a4@example.invalid'),
  ('a4000000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'u9-a4@example.invalid');
insert into public.organizations(id, name) values ('a4000000-0000-0000-0000-000000000a01', 'Org a4');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000a01', 'Local a4', 'local-a4', 'SH3000'),
  ('a4000000-0000-0000-0000-000000000b02', 'a4000000-0000-0000-0000-000000000a01', 'Local a4 solo', 'local-a4b', 'SH3001');
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id, active) values
  ('a4000000-0000-0000-0000-000000000c01', 'a4000000-0000-0000-0000-000000000b01', 'Mesero 1', '93000001', 'pin', 'a4000000-0000-0000-0000-000000000001', true),
  ('a4000000-0000-0000-0000-000000000c02', 'a4000000-0000-0000-0000-000000000b01', 'Mesero 2', '93000002', 'pin', 'a4000000-0000-0000-0000-000000000002', true),
  ('a4000000-0000-0000-0000-000000000c03', 'a4000000-0000-0000-0000-000000000b01', 'Encargado', '93000003', 'pin', 'a4000000-0000-0000-0000-000000000003', true),
  ('a4000000-0000-0000-0000-000000000c04', 'a4000000-0000-0000-0000-000000000b01', 'Dueño', '93000004', 'pin', 'a4000000-0000-0000-0000-000000000004', true),
  ('a4000000-0000-0000-0000-000000000c05', 'a4000000-0000-0000-0000-000000000b01', 'Mesero inactivo', '93000005', 'pin', null, false),
  ('a4000000-0000-0000-0000-000000000c06', 'a4000000-0000-0000-0000-000000000b01', 'Cajero', '93000006', 'pin', null, true),
  ('a4000000-0000-0000-0000-000000000c07', 'a4000000-0000-0000-0000-000000000b01', 'Encargado 2', '93000007', 'pin', null, true),
  ('a4000000-0000-0000-0000-000000000c11', 'a4000000-0000-0000-0000-000000000b02', 'Dueño solo', '93000011', 'pin', 'a4000000-0000-0000-0000-000000000006', true);
insert into public.staff_roles(local_id, staff_id, role) values
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c01', 'mesero'),
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c02', 'mesero'),
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c03', 'encargado'),
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c04', 'dueno'),
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c05', 'mesero'),
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c06', 'cajero'),
  ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c07', 'encargado'),
  ('a4000000-0000-0000-0000-000000000b02', 'a4000000-0000-0000-0000-000000000c11', 'dueno');
insert into public.tables(id, local_id, number) values
  ('a4000000-0000-0000-0000-000000000e01', 'a4000000-0000-0000-0000-000000000b01', 1),
  ('a4000000-0000-0000-0000-000000000e02', 'a4000000-0000-0000-0000-000000000b01', 2),
  ('a4000000-0000-0000-0000-000000000e03', 'a4000000-0000-0000-0000-000000000b01', 3),
  ('a4000000-0000-0000-0000-000000000e04', 'a4000000-0000-0000-0000-000000000b01', 4),
  ('a4000000-0000-0000-0000-000000000e05', 'a4000000-0000-0000-0000-000000000b01', 5),
  ('a4000000-0000-0000-0000-000000000e06', 'a4000000-0000-0000-0000-000000000b01', 6),
  ('a4000000-0000-0000-0000-000000000e07', 'a4000000-0000-0000-0000-000000000b01', 7),
  ('a4000000-0000-0000-0000-000000000e11', 'a4000000-0000-0000-0000-000000000b02', 1);
-- f01 y f02 abiertas de c01; f03 cerrada de c01 (no se toca); f04 abierta de c02.
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id, closed_at) values
  ('a4000000-0000-0000-0000-000000000f01', 'a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000e01', 'open', 'qr', 'a4000000-0000-0000-0000-000000000c01', null),
  ('a4000000-0000-0000-0000-000000000f02', 'a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000e02', 'open', 'qr', 'a4000000-0000-0000-0000-000000000c01', null),
  ('a4000000-0000-0000-0000-000000000f03', 'a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000e03', 'closed', 'qr', 'a4000000-0000-0000-0000-000000000c01', now()),
  ('a4000000-0000-0000-0000-000000000f04', 'a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000e04', 'open', 'qr', 'a4000000-0000-0000-0000-000000000c02', null),
  ('a4000000-0000-0000-0000-000000000f11', 'a4000000-0000-0000-0000-000000000b02', 'a4000000-0000-0000-0000-000000000e11', 'open', 'qr', 'a4000000-0000-0000-0000-000000000c11', null);

-- Instalación.
select ok(has_function_privilege('authenticated', 'public.start_shift()', 'execute'), 'authenticated can start a shift');
select is(has_function_privilege('anon', 'public.start_shift()', 'execute'), false, 'anon cannot start a shift');
select ok(has_function_privilege('authenticated', 'public.close_shift(uuid)', 'execute'), 'authenticated can close a shift');
select is(has_function_privilege('anon', 'public.close_shift(uuid)', 'execute'), false, 'anon cannot close a shift');
select is(has_function_privilege('authenticated', 'private.my_staff()', 'execute'), false, 'authenticated cannot call private.my_staff');

-- CA-01 / QA-01: iniciar dos veces deja un solo turno abierto.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.start_shift();
select public.start_shift();
reset role;
select is((select count(*)::int from public.shifts where staff_id = 'a4000000-0000-0000-0000-000000000c01' and ended_at is null), 1,
  'QA-01: starting twice leaves exactly one open shift');
select is((select local_id from public.shifts where staff_id = 'a4000000-0000-0000-0000-000000000c01'),
  'a4000000-0000-0000-0000-000000000b01'::uuid, 'QA-01: the shift belongs to the caller''s local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000009","role":"authenticated"}';
select throws_ok($$select public.start_shift()$$, 'P0001', 'forbidden', 'a user who is not staff cannot start a shift');
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is(public.close_shift(), null, 'closing without an open shift is a no-op');
reset role;
select is((select assigned_staff_id from public.table_sessions where id = 'a4000000-0000-0000-0000-000000000f04'),
  'a4000000-0000-0000-0000-000000000c02'::uuid, 'the no-op close keeps the waiter''s tables');

-- Destino inválido: uno mismo, inactivo, cajero, dueño, de otro local o inexistente.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.close_shift('a4000000-0000-0000-0000-000000000c01')$$, 'P0001', 'invalid_state', 'cannot hand over to oneself');
select throws_ok($$select public.close_shift('a4000000-0000-0000-0000-000000000c05')$$, 'P0001', 'invalid_state', 'cannot hand over to inactive staff');
select throws_ok($$select public.close_shift('a4000000-0000-0000-0000-000000000c06')$$, 'P0001', 'invalid_state', 'cannot hand over to a cashier');
select throws_ok($$select public.close_shift('a4000000-0000-0000-0000-000000000c04')$$, 'P0001', 'invalid_state', 'cannot hand over to the owner');
select throws_ok($$select public.close_shift('a4000000-0000-0000-0000-000000000c11')$$, 'P0001', 'invalid_state', 'cannot hand over to staff of another local');
select throws_ok($$select public.close_shift('a4000000-0000-0000-0000-0000000000ff')$$, 'P0001', 'invalid_state', 'cannot hand over to unknown staff');

-- CA-02 / QA-02: con receptor elegido, sus dos mesas abiertas pasan, el turno cierra y se audita.
select is(public.close_shift('a4000000-0000-0000-0000-000000000c02'),
  jsonb_build_object('handed_over_to', 'a4000000-0000-0000-0000-000000000c02', 'sessions', 2), 'QA-02: close reports the receiver and two tables');
reset role;
select is((select array_agg(assigned_staff_id::text order by id) from public.table_sessions
  where id in ('a4000000-0000-0000-0000-000000000f01', 'a4000000-0000-0000-0000-000000000f02', 'a4000000-0000-0000-0000-000000000f03')),
  array['a4000000-0000-0000-0000-000000000c02', 'a4000000-0000-0000-0000-000000000c02', 'a4000000-0000-0000-0000-000000000c01'],
  'QA-02: both open tables move to the receiver; the closed one is left alone');
select is((select (ended_at is not null)::text || ':' || handed_over_to::text from public.shifts where staff_id = 'a4000000-0000-0000-0000-000000000c01'),
  'true:a4000000-0000-0000-0000-000000000c02', 'QA-02: the shift is closed and records the receiver');
select is((select actor_staff_id::text || ':' || entity || ':' || jsonb_array_length(after -> 'sessions') || ':' || (after ->> 'handed_over_to')
  from public.audit_log where action = 'close_shift' and entity_id = (select id from public.shifts where staff_id = 'a4000000-0000-0000-0000-000000000c01')),
  'a4000000-0000-0000-0000-000000000c01:shift:2:a4000000-0000-0000-0000-000000000c02', 'QA-02 / RN-03: the close is audited with the moved tables');

-- CA-03 / QA-03: sin receptor, primero el encargado en turno (c03 en turno, c07 no).
insert into public.shifts(local_id, staff_id) values ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c03');
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('a4000000-0000-0000-0000-000000000f05', 'a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000e05', 'open', 'qr', 'a4000000-0000-0000-0000-000000000c01');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.start_shift();
select is(public.close_shift() ->> 'handed_over_to', 'a4000000-0000-0000-0000-000000000c03', 'QA-03: with no choice, the encargado on shift receives');
reset role;
select is((select assigned_staff_id from public.table_sessions where id = 'a4000000-0000-0000-0000-000000000f05'),
  'a4000000-0000-0000-0000-000000000c03'::uuid, 'QA-03: the table moves to the encargado on shift');

-- Sin encargado en turno: cualquier encargado activo antes que el dueño.
update public.shifts set ended_at = now() where staff_id = 'a4000000-0000-0000-0000-000000000c03' and ended_at is null;
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('a4000000-0000-0000-0000-000000000f06', 'a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000e06', 'open', 'qr', 'a4000000-0000-0000-0000-000000000c01');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.start_shift();
select public.close_shift();
reset role;
select ok((select assigned_staff_id from public.table_sessions where id = 'a4000000-0000-0000-0000-000000000f06')
  in ('a4000000-0000-0000-0000-000000000c03', 'a4000000-0000-0000-0000-000000000c07'),
  'QA-03: with no encargado on shift, an active encargado receives');

-- Sin encargados activos ni otro mesero en turno: nunca el dueño, las mesas siguen con quien cierra.
update public.staff set active = false where id in ('a4000000-0000-0000-0000-000000000c03', 'a4000000-0000-0000-0000-000000000c07');
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('a4000000-0000-0000-0000-000000000f07', 'a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000e07', 'open', 'qr', 'a4000000-0000-0000-0000-000000000c01');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.start_shift();
select public.close_shift();
reset role;
select is((select assigned_staff_id from public.table_sessions where id = 'a4000000-0000-0000-0000-000000000f07'),
  'a4000000-0000-0000-0000-000000000c01'::uuid, 'with no encargado nor waiter on shift, the owner does not receive and the waiter keeps the table');

-- Con otro mesero en turno, recibe él.
insert into public.shifts(local_id, staff_id) values ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000c02');
set local role authenticated;
select public.start_shift();
select is(public.close_shift() ->> 'handed_over_to', 'a4000000-0000-0000-0000-000000000c02', 'with no encargado, the waiter on shift receives');
reset role;

-- Nadie más en el local: el único dueño cierra y sus mesas siguen siendo suyas.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-0000-0000-000000000006","role":"authenticated"}';
select public.start_shift();
select is(public.close_shift(), jsonb_build_object('handed_over_to', null, 'sessions', 0), 'QA-03: with nobody else, nothing is handed over');
reset role;
select is((select assigned_staff_id from public.table_sessions where id = 'a4000000-0000-0000-0000-000000000f11'),
  'a4000000-0000-0000-0000-000000000c11'::uuid, 'QA-03: the only owner keeps the table');
select is((select count(*)::int from public.shifts where staff_id = 'a4000000-0000-0000-0000-000000000c11' and ended_at is not null), 1,
  'QA-03: the only owner''s shift is closed anyway');
select is((select count(*)::int from public.table_sessions where local_id in ('a4000000-0000-0000-0000-000000000b01', 'a4000000-0000-0000-0000-000000000b02')
  and status = 'open' and assigned_staff_id is null), 0, 'CA-03: no open table is left without an owner');

select * from finish();
rollback;
