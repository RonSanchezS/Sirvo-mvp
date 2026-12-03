begin;
select plan(11);

insert into public.organizations (id, name) values ('21000000-0000-0000-0000-000000000001', 'Pruebas PIN');
insert into public.locals (id, org_id, name, slug, staff_code)
values ('22000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 'Local PIN', 'pruebas-pin', 'TP0001');
insert into public.staff (id, local_id, name, phone, login_kind)
values ('23000000-0000-0000-0000-000000000001', '22000000-0000-0000-0000-000000000001', 'Mesero', '70000011', 'pin');

select ok(has_function_privilege('service_role', 'public.staff_pin_failed(uuid)', 'execute'), 'service_role can record failures');
select ok(not has_function_privilege('authenticated', 'public.staff_pin_failed(uuid)', 'execute'), 'authenticated cannot record failures');
select ok(not has_function_privilege('anon', 'public.staff_pin_changed(uuid)', 'execute'), 'anon cannot mark a PIN as changed');

select is(public.staff_pin_failed('23000000-0000-0000-0000-000000000001'), false, 'first failure does not lock');
select public.staff_pin_failed('23000000-0000-0000-0000-000000000001');
select public.staff_pin_failed('23000000-0000-0000-0000-000000000001');
select public.staff_pin_failed('23000000-0000-0000-0000-000000000001');
select is(public.staff_pin_failed('23000000-0000-0000-0000-000000000001'), true, 'fifth failure locks');
select is((select failed_pin_attempts from public.staff where id = '23000000-0000-0000-0000-000000000001'), 5, 'five failures counted');
select is((select count(*) from public.audit_log where action = 'lock_staff'), 1::bigint, 'lock is audited once');

select public.staff_pin_failed('23000000-0000-0000-0000-000000000001');
select is((select failed_pin_attempts from public.staff where id = '23000000-0000-0000-0000-000000000001'), 5, 'locked account stops counting');

select public.staff_pin_succeeded('23000000-0000-0000-0000-000000000001');
select is((select failed_pin_attempts from public.staff where id = '23000000-0000-0000-0000-000000000001'), 5, 'success does not reset a locked account');

select throws_ok(
  $$select public.staff_pin_changed('23000000-0000-0000-0000-000000000001')$$,
  'P0001', 'forbidden', 'locked account cannot change PIN');

update public.staff set locked = false, failed_pin_attempts = 2 where id = '23000000-0000-0000-0000-000000000001';
select public.staff_pin_changed('23000000-0000-0000-0000-000000000001');
select ok(
  (select not pin_must_change and failed_pin_attempts = 0 from public.staff where id = '23000000-0000-0000-0000-000000000001')
  and exists (select 1 from public.audit_log where action = 'change_pin'),
  'PIN change clears the flag and is audited');

select * from finish();
rollback;
