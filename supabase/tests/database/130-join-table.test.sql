begin;
select plan(23);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('40000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-40@example.invalid', true),
  ('40000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-40@example.invalid', true),
  ('40000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-40@example.invalid', false),
  ('40000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-40@example.invalid', false),
  ('40000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-40@example.invalid', false),
  ('40000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'u6-40@example.invalid', false),
  ('40000000-0000-0000-0000-000000000007', 'authenticated', 'authenticated', 'u7-40@example.invalid', false),
  ('40000000-0000-0000-0000-000000000008', 'authenticated', 'authenticated', 'u8-40@example.invalid', false),
  ('40000000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'u9-40@example.invalid', false),
  ('40000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'u10-40@example.invalid', false),
  ('40000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'u11-40@example.invalid', false),
  ('40000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'u12-40@example.invalid', false),
  ('40000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'u13-40@example.invalid', false),
  ('40000000-0000-0000-0000-00000000000e', 'authenticated', 'authenticated', 'u14-40@example.invalid', false);
insert into public.organizations(id, name) values ('40000000-0000-0000-0000-000000000a01', 'Org 40');
insert into public.locals(id, org_id, name, slug, staff_code, assignment_mode) values
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000a01', 'Local 40', 'local-40', 'AB4040', 'automatica'),
  ('40000000-0000-0000-0000-000000000b02', '40000000-0000-0000-0000-000000000a01', 'Local 40 zonas', 'local-40z', 'AB4041', 'zonas'),
  ('40000000-0000-0000-0000-000000000b03', '40000000-0000-0000-0000-000000000a01', 'Local 40 sin plan', 'local-40s', 'AB4042', 'automatica'),
  ('40000000-0000-0000-0000-000000000b04', '40000000-0000-0000-0000-000000000a01', 'Local 40 enc', 'local-40e', 'AB4043', 'automatica');
-- La organización paga; el local 3 tiene su propia suscripción pausada (tiene prioridad): solo consulta.
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '40000000-0000-0000-0000-000000000a01', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'local', '40000000-0000-0000-0000-000000000b03', id, 'mensual', 'paused' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind, pin_must_change, failed_pin_attempts, locked) values
  ('40000000-0000-0000-0000-000000000c03', '40000000-0000-0000-0000-000000000b01', 'Staff 3', '70000003', '40000000-0000-0000-0000-000000000003', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c04', '40000000-0000-0000-0000-000000000b01', 'Staff 4', '70000004', '40000000-0000-0000-0000-000000000004', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c05', '40000000-0000-0000-0000-000000000b01', 'Staff 5', '70000005', '40000000-0000-0000-0000-000000000005', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c06', '40000000-0000-0000-0000-000000000b01', 'Staff 6', '70000006', '40000000-0000-0000-0000-000000000006', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c08', '40000000-0000-0000-0000-000000000b02', 'Staff 8', '70000008', '40000000-0000-0000-0000-000000000008', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c09', '40000000-0000-0000-0000-000000000b02', 'Staff 9', '70000009', '40000000-0000-0000-0000-000000000009', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c0a', '40000000-0000-0000-0000-000000000b02', 'Staff 10', '70000010', '40000000-0000-0000-0000-00000000000a', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c0b', '40000000-0000-0000-0000-000000000b04', 'Staff 11', '70000011', '40000000-0000-0000-0000-00000000000b', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c0c', '40000000-0000-0000-0000-000000000b04', 'Staff 12', '70000012', '40000000-0000-0000-0000-00000000000c', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c0d', '40000000-0000-0000-0000-000000000b03', 'Staff 13', '70000013', '40000000-0000-0000-0000-00000000000d', 'pin', false, 0, false),
  ('40000000-0000-0000-0000-000000000c0e', '40000000-0000-0000-0000-000000000b04', 'Staff 14', '70000014', '40000000-0000-0000-0000-00000000000e', 'pin', false, 0, false);
insert into public.staff_roles(local_id, staff_id, role) values
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000c03', 'mesero'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000c04', 'mesero'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000c05', 'mesero'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000c06', 'encargado'),
  ('40000000-0000-0000-0000-000000000b02', '40000000-0000-0000-0000-000000000c08', 'mesero'),
  ('40000000-0000-0000-0000-000000000b02', '40000000-0000-0000-0000-000000000c09', 'mesero'),
  ('40000000-0000-0000-0000-000000000b02', '40000000-0000-0000-0000-000000000c0a', 'encargado'),
  ('40000000-0000-0000-0000-000000000b04', '40000000-0000-0000-0000-000000000c0b', 'encargado'),
  ('40000000-0000-0000-0000-000000000b04', '40000000-0000-0000-0000-000000000c0c', 'dueno'),
  ('40000000-0000-0000-0000-000000000b03', '40000000-0000-0000-0000-000000000c0d', 'dueno'),
  ('40000000-0000-0000-0000-000000000b04', '40000000-0000-0000-0000-000000000c0e', 'mesero');
-- Turnos abiertos: todos los meseros salvo el 14 y el encargado 11; el encargado 6 y los dueños no tienen turno.
insert into public.shifts(local_id, staff_id) values
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000c03'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000c04'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000c05'),
  ('40000000-0000-0000-0000-000000000b02', '40000000-0000-0000-0000-000000000c08'),
  ('40000000-0000-0000-0000-000000000b02', '40000000-0000-0000-0000-000000000c09'),
  ('40000000-0000-0000-0000-000000000b02', '40000000-0000-0000-0000-000000000c0a'),
  ('40000000-0000-0000-0000-000000000b04', '40000000-0000-0000-0000-000000000c0b');
insert into public.zones(id, local_id, name) values ('40000000-0000-0000-0000-000000000d01', '40000000-0000-0000-0000-000000000b02', 'Salon'), ('40000000-0000-0000-0000-000000000d02', '40000000-0000-0000-0000-000000000b02', 'Terraza');
insert into public.zone_assignments(local_id, zone_id, staff_id, shift_id)
select s.local_id, '40000000-0000-0000-0000-000000000d01'::uuid, s.staff_id, s.id from public.shifts s where s.staff_id = '40000000-0000-0000-0000-000000000c08'
union all
select s.local_id, '40000000-0000-0000-0000-000000000d02'::uuid, s.staff_id, s.id from public.shifts s where s.staff_id = '40000000-0000-0000-0000-000000000c09';
insert into public.tables(id, local_id, number, zone_id) values
  ('40000000-0000-0000-0000-000000000e01', '40000000-0000-0000-0000-000000000b01', 1, null),
  ('40000000-0000-0000-0000-000000000e02', '40000000-0000-0000-0000-000000000b01', 2, null),
  ('40000000-0000-0000-0000-000000000e03', '40000000-0000-0000-0000-000000000b01', 3, null),
  ('40000000-0000-0000-0000-000000000e04', '40000000-0000-0000-0000-000000000b01', 4, null),
  ('40000000-0000-0000-0000-000000000e05', '40000000-0000-0000-0000-000000000b01', 5, null),
  ('40000000-0000-0000-0000-000000000e06', '40000000-0000-0000-0000-000000000b01', 6, null),
  ('40000000-0000-0000-0000-000000000e08', '40000000-0000-0000-0000-000000000b01', 8, null),
  ('40000000-0000-0000-0000-000000000e09', '40000000-0000-0000-0000-000000000b01', 9, null),
  ('40000000-0000-0000-0000-000000000e15', '40000000-0000-0000-0000-000000000b02', 21, '40000000-0000-0000-0000-000000000d01'),
  ('40000000-0000-0000-0000-000000000e16', '40000000-0000-0000-0000-000000000b02', 22, '40000000-0000-0000-0000-000000000d02'),
  ('40000000-0000-0000-0000-000000000e17', '40000000-0000-0000-0000-000000000b02', 23, null),
  ('40000000-0000-0000-0000-000000000e1f', '40000000-0000-0000-0000-000000000b03', 31, null),
  ('40000000-0000-0000-0000-000000000e29', '40000000-0000-0000-0000-000000000b04', 41, null);
update public.tables set active = false where id = '40000000-0000-0000-0000-000000000e09';
-- Cargas previas en L1: el mesero 3 tiene 2 mesas abiertas; los meseros 4 y 5 tienen 1 cada uno.
insert into public.table_sessions(local_id, table_id, status, opened_via, assigned_staff_id) values
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000e01', 'open', 'qr', '40000000-0000-0000-0000-000000000c03'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000e02', 'open', 'qr', '40000000-0000-0000-0000-000000000c03'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000e03', 'open', 'qr', '40000000-0000-0000-0000-000000000c04'),
  ('40000000-0000-0000-0000-000000000b01', '40000000-0000-0000-0000-000000000e04', 'open', 'qr', '40000000-0000-0000-0000-000000000c05');
create temp table tok as select id, qr_token as qr, nfc_token as nfc from public.tables;
grant select on tok to authenticated, anon;
-- Simula al otro dispositivo que gana la carrera en la mesa 8: su sesión aparece justo antes del insert de join_table.
create function pg_temp.rival() returns trigger language plpgsql as $$
begin
  if pg_trigger_depth() = 1 and new.table_id = '40000000-0000-0000-0000-000000000e08' then
    insert into public.table_sessions(local_id, table_id, status, opened_via)
    values (new.local_id, new.table_id, 'open', 'mesero');
  end if;
  return new;
end;
$$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table j1 as select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e05')) j;
select ok((select j ->> 'opened_via' = 'qr' and (j ->> 'table_number')::int = 5 and j ->> 'local_name' = 'Local 40'
  and (j ->> 'can_order')::boolean and (j ->> 'needs_first_confirmation')::boolean and (j ->> 'local_id') = '40000000-0000-0000-0000-000000000b01'::text
  from j1), 'QR join returns session, local, table, via, can_order and first-confirmation flag');
reset role;
select is((select count(*)::int from public.table_sessions where table_id = '40000000-0000-0000-0000-000000000e05' and status = 'open'), 1, 'one open session for the table');
select ok((select assigned_staff_id in ('40000000-0000-0000-0000-000000000c04', '40000000-0000-0000-0000-000000000c05') from public.table_sessions where id = (select (j ->> 'session_id')::uuid from j1)),
  'automatic assignment picks one of the meseros with the lowest load (not the one with 2)');
select is((select count(*)::int from public.notifications
  where staff_id = (select assigned_staff_id from public.table_sessions where id = (select (j ->> 'session_id')::uuid from j1))
  and kind = 'mesa_abierta' and title = 'Mesa 5 abierta'), 1, 'assigned mesero is notified of the open table');
select ok(exists (select 1 from public.session_devices where session_id = (select (j ->> 'session_id')::uuid from j1) and device_uid = '40000000-0000-0000-0000-000000000001'),
  'the joining device is associated to the session');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select ok((select public.join_table((select nfc from tok where id = '40000000-0000-0000-0000-000000000e06')) ->> 'opened_via' = 'nfc'), 'NFC join opens the session via nfc');
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000002","role":"authenticated","is_anonymous":true}';
create temp table j2 as select public.join_table((select nfc from tok where id = '40000000-0000-0000-0000-000000000e05')) j;
select ok((select (select j ->> 'session_id' from j1) = j ->> 'session_id' and j ->> 'opened_via' = 'qr' from j2),
  'a second device joining the same table reuses the session');
reset role;
select is((select count(*)::int from public.table_sessions where table_id = '40000000-0000-0000-0000-000000000e05' and status = 'open'), 1, 'still a single open session after two joins');
select is((select count(*)::int from public.session_devices where session_id = (select (j ->> 'session_id')::uuid from j1)), 2, 'both devices are associated to the same session');
create trigger rival before insert on public.table_sessions for each row execute function pg_temp.rival();
set local role authenticated;
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table j3 as select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e08')) j;
reset role;
drop trigger rival on public.table_sessions;
select ok((select j ->> 'opened_via' = 'mesero' and (j ->> 'session_id')::uuid = (select id from public.table_sessions where table_id = '40000000-0000-0000-0000-000000000e08' and status = 'open')
  from j3), 'losing the creation race returns the session created by the other device');
select is((select count(*)::int from public.table_sessions where table_id = '40000000-0000-0000-0000-000000000e08' and status = 'open'), 1, 'the partial unique index leaves one open session');
set local role authenticated;
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.join_table('zzzzzzzzzzzzzzzzzzzzzz')$$, 'P0001', 'not_found', 'unknown token is not_found');
select throws_ok($$select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e09'))$$, 'P0001', 'not_found', 'inactive table is not_found');
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000007","role":"authenticated"}';
select throws_ok($$select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e06'))$$, 'P0001', 'forbidden', 'a signed-in non-staff user cannot join');
set local request.jwt.claims = '{}';
select throws_ok($$select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e06'))$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000003","role":"authenticated"}';
select lives_ok($$select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e06'))$$, 'staff of the local can join');
set local request.jwt.claims = '{"sub":"40000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table z as select (select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e15'))) a,
  (select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e16'))) b,
  (select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e17'))) c;
create temp table f as select (select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e29'))) e,
  (select public.join_table((select qr from tok where id = '40000000-0000-0000-0000-000000000e1f'))) d;
reset role;
select is((select assigned_staff_id from public.table_sessions where id = (select (a ->> 'session_id')::uuid from z)), '40000000-0000-0000-0000-000000000c08', 'zones mode: the staff of the zone is assigned');
select is((select assigned_staff_id from public.table_sessions where id = (select (b ->> 'session_id')::uuid from z)), '40000000-0000-0000-0000-000000000c09', 'zones mode: another zone goes to its own staff');
select is((select assigned_staff_id from public.table_sessions where id = (select (c ->> 'session_id')::uuid from z)), '40000000-0000-0000-0000-000000000c0a', 'zones mode: a table without zone falls back to the encargado on shift');
select is((select assigned_staff_id from public.table_sessions where id = (select (e ->> 'session_id')::uuid from f)), '40000000-0000-0000-0000-000000000c0b', 'no meseros on shift: the encargado on shift is assigned');
select is((select assigned_staff_id from public.table_sessions where id = (select (d ->> 'session_id')::uuid from f)), '40000000-0000-0000-0000-000000000c0d', 'no encargado: the dueno of the local is assigned');
select ok((select not (d ->> 'can_order')::boolean from f), 'can_order is false when the local cannot take orders');
set local role anon;
select throws_ok($$select public.join_table('zzzzzzzzzzzzzzzzzzzzzz')$$, '42501', null, 'the anon role cannot execute join_table');
select * from finish();
rollback;
