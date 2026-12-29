begin;
select plan(13);

-- Local b01 con límite de 10 h: c01 mesero (11 h), c02 mesero (9 h), c03 dueño (11 h). Local b02 sin límite: c11 (100 h).
insert into public.organizations(id, name) values ('b4100000-0000-0000-0000-000000000a01', 'Org b41');
insert into public.locals(id, org_id, name, slug, staff_code, shift_max_hours) values
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000a01', 'Local b41', 'local-b41', 'SL4100', 10),
  ('b4100000-0000-0000-0000-000000000b02', 'b4100000-0000-0000-0000-000000000a01', 'Local b41 libre', 'local-b41b', 'SL4101', null);
insert into public.staff(id, local_id, name, phone, login_kind) values
  ('b4100000-0000-0000-0000-000000000c01', 'b4100000-0000-0000-0000-000000000b01', 'Ana', '94100001', 'pin'),
  ('b4100000-0000-0000-0000-000000000c02', 'b4100000-0000-0000-0000-000000000b01', 'Beto', '94100002', 'pin'),
  ('b4100000-0000-0000-0000-000000000c03', 'b4100000-0000-0000-0000-000000000b01', 'Dueño', '94100003', 'pin'),
  ('b4100000-0000-0000-0000-000000000c11', 'b4100000-0000-0000-0000-000000000b02', 'Caro', '94100011', 'pin');
insert into public.staff_roles(local_id, staff_id, role) values
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000c01', 'mesero'),
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000c02', 'mesero'),
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000c03', 'dueno'),
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000c03', 'mesero'),
  ('b4100000-0000-0000-0000-000000000b02', 'b4100000-0000-0000-0000-000000000c11', 'mesero');
insert into public.tables(id, local_id, number) values ('b4100000-0000-0000-0000-000000000e01', 'b4100000-0000-0000-0000-000000000b01', 1);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, assigned_staff_id) values
  ('b4100000-0000-0000-0000-000000000f01', 'b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000e01', 'open', 'qr', 'b4100000-0000-0000-0000-000000000c01');
insert into public.shifts(local_id, staff_id, started_at) values
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000c01', now() - interval '11 hours'),
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000c02', now() - interval '9 hours'),
  ('b4100000-0000-0000-0000-000000000b01', 'b4100000-0000-0000-0000-000000000c03', now() - interval '10 hours 30 minutes'),
  ('b4100000-0000-0000-0000-000000000b02', 'b4100000-0000-0000-0000-000000000c11', now() - interval '100 hours');

create function pg_temp.is_open(p_staff uuid) returns boolean language sql as
  $$select exists (select 1 from public.shifts where staff_id = p_staff and ended_at is null)$$;
create function pg_temp.notices(p_staff uuid) returns integer language sql as
  $$select count(*)::int from public.notifications where staff_id = p_staff and kind = 'turno'$$;

select is((select count(*)::int from cron.job where jobname = 'sirvo-shift-limit'
  and schedule = '*/5 * * * *' and command = 'select private.job_shift_limit()'), 1, 'the cron job runs every five minutes');
select is(has_function_privilege('authenticated', 'private.job_shift_limit()', 'execute'), false, 'authenticated cannot run the job');
select is(has_function_privilege('authenticated', 'private.finish_shift(public.shifts, uuid, text)', 'execute'), false, 'authenticated cannot finish shifts of others');

select private.job_shift_limit();
select is(pg_temp.is_open('b4100000-0000-0000-0000-000000000c01'), false, 'a shift over the limit is closed');
select is(pg_temp.is_open('b4100000-0000-0000-0000-000000000c02'), true, 'a shift under the limit stays open');
select is(pg_temp.is_open('b4100000-0000-0000-0000-000000000c11'), true, 'a local without a limit never closes shifts');
select is((select assigned_staff_id from public.table_sessions where id = 'b4100000-0000-0000-0000-000000000f01'),
  'b4100000-0000-0000-0000-000000000c02'::uuid, 'the table goes to the waiter on shift, not to the owner who is also a waiter on shift');
select is(pg_temp.notices('b4100000-0000-0000-0000-000000000c01'), 1, 'the person is told the shift closed');
select is((select title || '|' || body from public.notifications where staff_id = 'b4100000-0000-0000-0000-000000000c02' and kind = 'turno'),
  'Recibiste 1 mesa|Se cerró el turno de Ana.', 'the receiver is told about the table');
select is((select reason from public.audit_log where action = 'close_shift' and entity_id =
  (select id from public.shifts where staff_id = 'b4100000-0000-0000-0000-000000000c01')), 'duracion_maxima', 'the automatic close is audited with its reason');

select private.job_shift_limit();
select is(pg_temp.notices('b4100000-0000-0000-0000-000000000c01'), 1, 'running again does not repeat the notice');

-- Último en turno: se cierra y su mesa sigue a su cargo, sin aviso de traspaso.
update public.shifts set started_at = now() - interval '12 hours' where staff_id = 'b4100000-0000-0000-0000-000000000c02';
select private.job_shift_limit();
select is(pg_temp.is_open('b4100000-0000-0000-0000-000000000c02'), false, 'the last shift is closed too');
select is((select assigned_staff_id from public.table_sessions where id = 'b4100000-0000-0000-0000-000000000f01'),
  'b4100000-0000-0000-0000-000000000c02'::uuid, 'with nobody else the table keeps its waiter');

select * from finish();
rollback;
