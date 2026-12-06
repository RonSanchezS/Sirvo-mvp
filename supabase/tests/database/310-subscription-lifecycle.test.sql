begin;
select plan(29);

-- Todos los locales: America/La_Paz, cierre 04:00 (valores por defecto).
-- a01/b01/s1: trial que vence 2026-11-01 10:00; c01 dueño (u1), c02 encargado (u2), c03 mesero con usuario anónimo (n34).
-- a02/b02/s2: active que vence 2026-11-01 04:00 (7 días después cae justo en un cierre); Fundador vigente.
-- a03/b03/s3: active con cancel_at_period_end que vence 2026-11-01 10:00.
-- a04/b04/s4: principal con baja pendiente a entrada y Fundador que vencen 2026-11-01 10:00.
insert into auth.users (id, aud, role, email, is_anonymous, created_at, last_sign_in_at) values
  ('b3900000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-b39@example.invalid', false, now(), null),
  ('b3900000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-b39@example.invalid', false, now(), null),
  ('b3900000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'u9-b39@example.invalid', false, now(), null),
  -- Limpieza con fake_now 2026-12-01 12:00: 29, 30 y 31 días; 31 días en una mesa abierta; 31 días con ingreso reciente; personal.
  ('b3900000-0000-0000-0000-000000000a29', 'authenticated', 'authenticated', null, true, '2026-11-02 12:00-04', null),
  ('b3900000-0000-0000-0000-000000000a30', 'authenticated', 'authenticated', null, true, '2026-11-01 12:00-04', null),
  ('b3900000-0000-0000-0000-000000000a31', 'authenticated', 'authenticated', null, true, '2026-10-31 12:00-04', null),
  ('b3900000-0000-0000-0000-000000000a32', 'authenticated', 'authenticated', null, true, '2026-10-31 12:00-04', null),
  ('b3900000-0000-0000-0000-000000000a33', 'authenticated', 'authenticated', null, true, '2026-10-31 12:00-04', '2026-11-30 12:00-04'),
  ('b3900000-0000-0000-0000-000000000a34', 'authenticated', 'authenticated', null, true, '2026-10-22 12:00-04', null);
insert into public.sirvo_admins(user_id) values ('b3900000-0000-0000-0000-000000000009');
insert into public.organizations(id, name) values
  ('b3900000-0000-0000-0000-000000000a01', 'Org b39 trial'), ('b3900000-0000-0000-0000-000000000a02', 'Org b39 borde'),
  ('b3900000-0000-0000-0000-000000000a03', 'Org b39 baja'), ('b3900000-0000-0000-0000-000000000a04', 'Org b39 plan');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000a01', 'Local b39 1', 'local-b39-1', 'SL3901'),
  ('b3900000-0000-0000-0000-000000000b02', 'b3900000-0000-0000-0000-000000000a02', 'Local b39 2', 'local-b39-2', 'SL3902'),
  ('b3900000-0000-0000-0000-000000000b03', 'b3900000-0000-0000-0000-000000000a03', 'Local b39 3', 'local-b39-3', 'SL3903'),
  ('b3900000-0000-0000-0000-000000000b04', 'b3900000-0000-0000-0000-000000000a04', 'Local b39 4', 'local-b39-4', 'SL3904');
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('b3900000-0000-0000-0000-000000000c01', 'b3900000-0000-0000-0000-000000000b01', 'Dueña', '93900001', 'email', 'b3900000-0000-0000-0000-000000000001'),
  ('b3900000-0000-0000-0000-000000000c02', 'b3900000-0000-0000-0000-000000000b01', 'Encargado', '93900002', 'pin', 'b3900000-0000-0000-0000-000000000002'),
  ('b3900000-0000-0000-0000-000000000c03', 'b3900000-0000-0000-0000-000000000b01', 'Mesero', '93900003', 'pin', 'b3900000-0000-0000-0000-000000000a34');
insert into public.staff_roles(local_id, staff_id, role) values
  ('b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000c01', 'dueno'),
  ('b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000c02', 'encargado'),
  ('b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000c03', 'mesero');
insert into public.subscriptions(id, payer_type, payer_id, plan_id, period, status, trial_ends_at, current_period_end,
  cancel_at_period_end, pending_plan_id, pending_plan_effective_at, founder_eligible, founder_discount_pct, founder_ends_at) values
  ('b3900000-0000-0000-0000-000000005001', 'org', 'b3900000-0000-0000-0000-000000000a01', (select id from public.plans where key = 'entrada'),
   'mensual', 'trial', '2026-11-01 10:00-04', null, false, null, null, false, null, null),
  ('b3900000-0000-0000-0000-000000005002', 'org', 'b3900000-0000-0000-0000-000000000a02', (select id from public.plans where key = 'entrada'),
   'mensual', 'active', null, '2026-11-01 04:00-04', false, null, null, true, 15, '2027-01-01 00:00-04'),
  ('b3900000-0000-0000-0000-000000005003', 'org', 'b3900000-0000-0000-0000-000000000a03', (select id from public.plans where key = 'entrada'),
   'mensual', 'active', null, '2026-11-01 10:00-04', true, null, null, false, null, null),
  ('b3900000-0000-0000-0000-000000005004', 'org', 'b3900000-0000-0000-0000-000000000a04', (select id from public.plans where key = 'principal'),
   'mensual', 'active', null, '2026-12-15 00:00-04', false, (select id from public.plans where key = 'entrada'), '2026-11-01 10:00-04',
   true, 15, '2026-11-01 10:00-04');
insert into public.tables(id, local_id, number) values ('b3900000-0000-0000-0000-000000000e01', 'b3900000-0000-0000-0000-000000000b01', 1);
insert into public.table_sessions(id, local_id, table_id, status, opened_via, closed_at) values
  ('b3900000-0000-0000-0000-000000000f01', 'b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000e01', 'open', 'qr', null),
  ('b3900000-0000-0000-0000-000000000f02', 'b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000e01', 'closed', 'qr', now());
insert into public.session_devices(local_id, session_id, device_uid) values
  ('b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000f01', 'b3900000-0000-0000-0000-000000000a32'),
  ('b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000f02', 'b3900000-0000-0000-0000-000000000a31');
insert into public.categories(id, local_id, name, position, active) values
  ('b3900000-0000-0000-0000-000000001001', 'b3900000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes(id, local_id, category_id, name, position) values
  ('b3900000-0000-0000-0000-00000000d001', 'b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000001001', 'Sopa', 1);
insert into public.dish_portions(id, local_id, dish_id, name, price_cents, position) values
  ('b3900000-0000-0000-0000-00000000d101', 'b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-00000000d001', 'Única', 1500, 1);
insert into public.cart_items(id, local_id, session_id, device_uid, dish_id, portion_id, qty, unit_price_cents, reserved_until) values
  ('b3900000-0000-0000-0000-00000000ca01', 'b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000f01',
   'b3900000-0000-0000-0000-000000000a29', 'b3900000-0000-0000-0000-00000000d001', 'b3900000-0000-0000-0000-00000000d101', 1, 1500, now()),
  ('b3900000-0000-0000-0000-00000000ca02', 'b3900000-0000-0000-0000-000000000b01', 'b3900000-0000-0000-0000-000000000f02',
   'b3900000-0000-0000-0000-000000000a31', 'b3900000-0000-0000-0000-00000000d001', 'b3900000-0000-0000-0000-00000000d101', 1, 1500, now());

-- Instalación y reloj (5). CA-06 / RN-03.
select is(private.now(), now(), 'without sirvo.fake_now, private.now() is now()');
set local sirvo.fake_now = '2026-11-01 09:59:59-04';
select is(private.now(), '2026-11-01 09:59:59-04'::timestamptz, 'CA-06: private.now() returns sirvo.fake_now');
select is((select count(*)::int from cron.job where jobname = 'sirvo-subscription-cycle'
  and schedule = '0 * * * *' and command = 'select private.job_subscription_cycle()'), 1, 'DoD: the lifecycle job runs every hour');
select is((select count(*)::int from cron.job where jobname = 'sirvo-cleanup'
  and schedule = '30 8 * * *' and command = 'select private.job_cleanup()'), 1, 'DoD: the cleanup job runs daily');
select ok(not has_function_privilege('authenticated', 'private.job_subscription_cycle()', 'execute')
  and not has_function_privilege('authenticated', 'private.job_cleanup()', 'execute')
  and not has_function_privilege('anon', 'public.admin_subscription_status(uuid)', 'execute'),
  'jobs are closed to API roles and the status RPC to anon');

-- QA-01 / CA-01 (4): un segundo antes del vencimiento sigue en trial; al vencer pasa a grace con D16 y avisa al dueño.
select private.job_subscription_cycle();
select is((select status from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005001'), 'trial',
  'QA-01: one second before expiry the trial stays trial');
set local sirvo.fake_now = '2026-11-01 10:00-04';
select private.job_subscription_cycle();
select is((select status || ' ' || grace_ends_at from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005001'),
  'grace ' || '2026-11-09 04:00-04'::timestamptz,
  'QA-01 / RN-02: expired trial goes to grace until the first close 7 days or more later');
select is((select grace_ends_at from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005002'),
  '2026-11-08 04:00-04'::timestamptz, 'RN-02: when expiry + 7 days is a close, grace ends exactly there');
select is((select string_agg(staff_id || ' ' || title || ' ' || body || ' ' || url, ',') from public.notifications
  where local_id = 'b3900000-0000-0000-0000-000000000b01' and kind = 'suscripcion'),
  'b3900000-0000-0000-0000-000000000c01 Tu suscripción venció Se pausará el 09/11/2026 a las 04:00. Registra el pago para seguir operando. /admin',
  'CA-01: the owner, and only the owner, gets one notice with the pause date');

-- QA-05 (2): repetir el job en el mismo instante no transiciona ni avisa de nuevo.
select private.job_subscription_cycle();
select is((select count(*)::int from public.notifications where kind = 'suscripcion'
  and local_id = 'b3900000-0000-0000-0000-000000000b01'), 1, 'QA-05: a second run sends no duplicate notice');
select is((select count(*)::int from public.audit_log where entity_id = 'b3900000-0000-0000-0000-000000005001'
  and action = 'subscription_grace'), 1, 'QA-05: a second run records no duplicate transition');

-- En grace se sigue operando y /admin recibe la fecha de pausa (2).
set local role authenticated;
set local request.jwt.claims = '{"sub":"b3900000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(private.can_manage_writable_local('b3900000-0000-0000-0000-000000000b01'), 'a local in grace stays writable');
set local request.jwt.claims = '{"sub":"b3900000-0000-0000-0000-000000000002","role":"authenticated"}';
select ok((select x ->> 'status' = 'grace' and (x ->> 'grace_ends_at')::timestamptz = '2026-11-09 04:00-04'
    and (x ->> 'expired_at')::timestamptz = '2026-11-01 10:00-04' and x ->> 'timezone' = 'America/La_Paz'
  from public.admin_subscription_status('b3900000-0000-0000-0000-000000000b01') x),
  'CA-05: a manager reads the status, expiry and pause instant for the banner');
reset role;
set local request.jwt.claims = '{}';

-- QA-01 / CA-02 (2): pausa exactamente al cierre.
set local sirvo.fake_now = '2026-11-09 03:59:59-04';
select private.job_subscription_cycle();
select is((select status from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005001'), 'grace',
  'QA-01: one second before the close it stays in grace');
set local sirvo.fake_now = '2026-11-09 04:00-04';
select private.job_subscription_cycle();
select is((select status from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005001'), 'paused',
  'QA-01 / CA-02: at the close it is paused');

-- QA-04 / RN-05 (2): en paused, el panel no escribe y el comensal no pide.
set local role authenticated;
set local request.jwt.claims = '{"sub":"b3900000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$update public.dishes set name = 'Pausado' where id = 'b3900000-0000-0000-0000-00000000d001'$$,
  'P0001', 'read_only', 'QA-04: a paused subscription rejects manager writes');
reset role;
select is(private.can_take_orders('b3900000-0000-0000-0000-000000000b01'), false, 'QA-04: a paused local takes no orders');

-- Reactivación tras el pago registrado por Sirvo (3).
set local role authenticated;
set local request.jwt.claims = '{"sub":"b3900000-0000-0000-0000-000000000009","role":"authenticated"}';
select lives_ok($$select public.sirvo_register_subscription_payment('b3900000-0000-0000-0000-000000005001',
  25000, 'qr', 'ref-b39', '2026-11-09', '2026-12-09')$$, 'Sirvo registers the payment of a paused subscription');
reset role;
set local request.jwt.claims = '{}';
select is((select status || ' ' || coalesce(grace_ends_at::text, '-') from public.subscriptions
  where id = 'b3900000-0000-0000-0000-000000005001'), 'active -', 'the payment turns paused into active');
set local sirvo.fake_now = '2026-11-09 05:00-04';
select private.job_subscription_cycle();
select ok((select status = 'active' from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005001')
  and private.can_take_orders('b3900000-0000-0000-0000-000000000b01'), 'the next run keeps it active and operating');

-- QA-02 / CA-03 (6): baja al fin de periodo y plan pendiente, aplicados una vez.
select ok((select status = 'canceled' and grace_ends_at is null from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005003')
  and not exists (select 1 from public.audit_log where entity_id = 'b3900000-0000-0000-0000-000000005003' and action = 'subscription_grace')
  and not private.can_take_orders('b3900000-0000-0000-0000-000000000b03'),
  'QA-02: cancel_at_period_end goes straight to canceled, without grace, and stops orders');
select is((select count(*)::int from public.audit_log where entity_id = 'b3900000-0000-0000-0000-000000005003'
  and action = 'subscription_canceled'), 1, 'QA-02: the cancellation is applied once across runs');
set local sirvo.fake_now = '2026-11-01 09:59:59-04';
select private.apply_due_sirvo_plan_changes();
select is((select pending_plan_id from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005004'),
  (select id from public.plans where key = 'entrada'), 'QA-02: before its instant the pending plan waits');
set local sirvo.fake_now = '2026-11-01 10:00-04';
select private.apply_due_sirvo_plan_changes();
select private.apply_due_sirvo_plan_changes();
select ok((select plan_id = (select id from public.plans where key = 'entrada') and pending_plan_id is null
  and pending_plan_effective_at is null and status = 'active'
  from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005004'), 'QA-02: the pending plan is applied at its instant');
select is((select count(*)::int from public.audit_log where entity_id = 'b3900000-0000-0000-0000-000000005004'
  and action = 'sirvo_apply_plan_change'), 1, 'QA-02: the pending plan is applied once across runs');
select ok((select not founder_eligible and founder_discount_pct is null and founder_ends_at is null
    from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005004')
  and (select founder_eligible and founder_discount_pct = 15 from public.subscriptions where id = 'b3900000-0000-0000-0000-000000005002'),
  'CA-04: an expired founder discount is removed and a current one is kept');

-- QA-03 / CA-04 (3): limpieza con límites de 29/30/31 días.
set local sirvo.fake_now = '2026-12-01 12:00-04';
select private.job_cleanup();
select is(array(select id from auth.users where id in ('b3900000-0000-0000-0000-000000000a29',
    'b3900000-0000-0000-0000-000000000a30', 'b3900000-0000-0000-0000-000000000a31') order by id),
  array['b3900000-0000-0000-0000-000000000a29', 'b3900000-0000-0000-0000-000000000a30']::uuid[],
  'QA-03: anonymous users of 29 and exactly 30 days stay; 31 days are deleted');
select is((select count(*)::int from auth.users where id in ('b3900000-0000-0000-0000-000000000a32',
    'b3900000-0000-0000-0000-000000000a33', 'b3900000-0000-0000-0000-000000000a34',
    'b3900000-0000-0000-0000-000000000001', 'b3900000-0000-0000-0000-000000000002')), 5,
  'QA-03: old anonymous users at an open table, recently signed in or linked to staff, and staff users stay');
select is(array(select id from public.cart_items where id in ('b3900000-0000-0000-0000-00000000ca01',
    'b3900000-0000-0000-0000-00000000ca02')), array['b3900000-0000-0000-0000-00000000ca01']::uuid[],
  'QA-03: carts of closed sessions are deleted and open ones are kept');

select * from finish();
rollback;
