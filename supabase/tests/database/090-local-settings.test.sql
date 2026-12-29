begin;
select plan(17);
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('18000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'enc18@example.invalid', false),
  ('18000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'mes18@example.invalid', false);
insert into public.organizations(id, name) values ('18000000-0000-0000-0000-0000000000a1', 'Org 18');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('18000000-0000-0000-0000-0000000000b1', '18000000-0000-0000-0000-0000000000a1', 'Local 18', 'local-18', 'AB1818'),
  ('18000000-0000-0000-0000-0000000000b2', '18000000-0000-0000-0000-0000000000a1', 'Local 18b', 'local-18b', 'AB1819');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '18000000-0000-0000-0000-0000000000a1', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind) values
  ('18000000-0000-0000-0000-0000000000c1', '18000000-0000-0000-0000-0000000000b1', 'Enc', '70000181', '18000000-0000-0000-0000-000000000001', 'pin'),
  ('18000000-0000-0000-0000-0000000000c2', '18000000-0000-0000-0000-0000000000b1', 'Mes', '70000182', '18000000-0000-0000-0000-000000000002', 'pin');
insert into public.staff_roles(local_id, staff_id, role) values
  ('18000000-0000-0000-0000-0000000000b1', '18000000-0000-0000-0000-0000000000c1', 'encargado'),
  ('18000000-0000-0000-0000-0000000000b1', '18000000-0000-0000-0000-0000000000c2', 'mesero');

select is((select public from storage.buckets where id = 'local-assets'), true, 'bucket local-assets is public');

set local role authenticated;
set local request.jwt.claims = '{"sub":"18000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$update public.locals set order_mode = 'aprobacion', assignment_mode = 'zonas', day_close_time = '03:00',
  ready_timeout_min = 10 where id = '18000000-0000-0000-0000-0000000000b1'$$, 'manager updates settings');
select is((select ready_timeout_min from public.local_manager_settings_v where id = '18000000-0000-0000-0000-0000000000b1'), 10, 'persisted');
select throws_ok($$update public.locals set ready_timeout_min = 61 where id = '18000000-0000-0000-0000-0000000000b1'$$, '23514', null, 'timeout 61 rejected');
select throws_ok($$update public.locals set ready_timeout_min = 0 where id = '18000000-0000-0000-0000-0000000000b1'$$, '23514', null, 'timeout 0 rejected');
select throws_ok($$update public.locals set qr_payment_image_path = '18000000-0000-0000-0000-0000000000b2/x.png'
  where id = '18000000-0000-0000-0000-0000000000b1'$$, 'P0001', 'invalid_state', 'QR path of another local rejected');
select lives_ok($$insert into storage.objects(bucket_id, name, owner_id) values ('local-assets', '18000000-0000-0000-0000-0000000000b1/qr.png', '18000000-0000-0000-0000-000000000001')$$, 'manager uploads to own folder');
select throws_ok($$insert into storage.objects(bucket_id, name) values ('local-assets', '18000000-0000-0000-0000-0000000000b2/qr.png')$$, '42501', null, 'manager cannot upload to other local');
select throws_ok($$insert into storage.objects(bucket_id, name) values ('local-assets', 'no-es-uuid/qr.png')$$, '42501', null, 'non-uuid folder denied');

set local request.jwt.claims = '{"sub":"18000000-0000-0000-0000-000000000002","role":"authenticated"}';
update public.locals set order_mode = 'directo' where id = '18000000-0000-0000-0000-0000000000b1';
select throws_ok($$insert into storage.objects(bucket_id, name) values ('local-assets', '18000000-0000-0000-0000-0000000000b1/hack.png')$$, '42501', null, 'waiter cannot upload');
select is((select count(*) from storage.objects where name = '18000000-0000-0000-0000-0000000000b1/qr.png'), 1::bigint, 'objects are publicly readable');

reset role;
-- authenticated solo puede leer id, name y slug de locals; se verifica como superusuario.
select is((select order_mode from public.locals where id = '18000000-0000-0000-0000-0000000000b1'), 'aprobacion', 'waiter update changes nothing');
select is((select (before->>'order_mode') || '>' || (after->>'order_mode') from public.audit_log
  where action = 'local_settings_update' and local_id = '18000000-0000-0000-0000-0000000000b1'), 'directo>aprobacion', 'audit has before/after');
select is((select count(*) from public.audit_log where action = 'local_settings_update'), 1::bigint, 'only the successful update audited');

set local role authenticated;
set local request.jwt.claims = '{"sub":"18000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$update public.locals set shift_max_hours = 10 where id = '18000000-0000-0000-0000-0000000000b1'$$, 'manager sets the shift limit');
select is((select shift_max_hours from public.local_manager_settings_v where id = '18000000-0000-0000-0000-0000000000b1'), 10, 'the shift limit is persisted');
select throws_ok($$update public.locals set shift_max_hours = 25 where id = '18000000-0000-0000-0000-0000000000b1'$$, '23514', null, 'shift limit 25 rejected');
select * from finish();
rollback;
