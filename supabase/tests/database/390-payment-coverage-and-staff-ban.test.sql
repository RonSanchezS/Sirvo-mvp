begin;
select plan(12);

-- s1: pausada, venció 2026-11-01. s2: activa hasta 2026-12-20. Reloj: 2026-12-01 12:00.
-- c01 dueño (u1), c02 mesero (u2), c03 mesero (u3); u9 administra Sirvo.
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('c3900000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-c39@example.invalid', false),
  ('c3900000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-c39@example.invalid', false),
  ('c3900000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-c39@example.invalid', false),
  ('c3900000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'u9-c39@example.invalid', false);
insert into public.sirvo_admins(user_id) values ('c3900000-0000-0000-0000-000000000009');
insert into public.organizations(id, name) values
  ('c3900000-0000-0000-0000-000000000a01', 'Org c39 pausada'), ('c3900000-0000-0000-0000-000000000a02', 'Org c39 activa');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('c3900000-0000-0000-0000-000000000b01', 'c3900000-0000-0000-0000-000000000a01', 'Local c39 1', 'local-c39-1', 'PC3901'),
  ('c3900000-0000-0000-0000-000000000b02', 'c3900000-0000-0000-0000-000000000a02', 'Local c39 2', 'local-c39-2', 'PC3902');
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id) values
  ('c3900000-0000-0000-0000-000000000c01', 'c3900000-0000-0000-0000-000000000b02', 'Dueña', '73900001', 'email', 'c3900000-0000-0000-0000-000000000001'),
  ('c3900000-0000-0000-0000-000000000c02', 'c3900000-0000-0000-0000-000000000b02', 'Mesero', '73900002', 'pin', 'c3900000-0000-0000-0000-000000000002'),
  ('c3900000-0000-0000-0000-000000000c03', 'c3900000-0000-0000-0000-000000000b02', 'Otro mesero', '73900003', 'pin', 'c3900000-0000-0000-0000-000000000003');
insert into public.staff_roles(local_id, staff_id, role) values
  ('c3900000-0000-0000-0000-000000000b02', 'c3900000-0000-0000-0000-000000000c01', 'dueno'),
  ('c3900000-0000-0000-0000-000000000b02', 'c3900000-0000-0000-0000-000000000c02', 'mesero'),
  ('c3900000-0000-0000-0000-000000000b02', 'c3900000-0000-0000-0000-000000000c03', 'mesero');
insert into public.subscriptions(id, payer_type, payer_id, plan_id, period, status, current_period_end, grace_ends_at) values
  ('c3900000-0000-0000-0000-000000005001', 'org', 'c3900000-0000-0000-0000-000000000a01', (select id from public.plans where key = 'entrada'),
   'mensual', 'paused', '2026-11-01 00:00-04', '2026-11-08 04:00-04'),
  ('c3900000-0000-0000-0000-000000005002', 'org', 'c3900000-0000-0000-0000-000000000a02', (select id from public.plans where key = 'entrada'),
   'mensual', 'active', '2026-12-20 00:00-04', null);

set local sirvo.fake_now = '2026-12-01 12:00-04';
set local role authenticated;
set local request.jwt.claims = '{"sub":"c3900000-0000-0000-0000-000000000009","role":"authenticated"}';

-- Caso 09: pausada + periodo que ya terminó.
select lives_ok($$select public.sirvo_register_subscription_payment('c3900000-0000-0000-0000-000000005001',
  25000, 'qr', 'historico', '2026-11-01', '2026-12-01')$$, 'a payment for an elapsed period is accepted');
reset role;
select is((select count(*)::int from public.subscription_payments where subscription_id = 'c3900000-0000-0000-0000-000000005001'),
  1, 'the payment is recorded');
select ok((select status = 'paused' and grace_ends_at = '2026-11-08 04:00-04' and current_period_end = '2026-12-01 00:00-04'
  from public.subscriptions where id = 'c3900000-0000-0000-0000-000000005001'),
  'the subscription stays paused, keeps its grace end and moves its paid period');

-- Pausada + periodo vigente.
set local role authenticated;
select lives_ok($$select public.sirvo_register_subscription_payment('c3900000-0000-0000-0000-000000005001',
  25000, 'qr', 'vigente', '2026-12-01', '2027-01-01')$$, 'a payment covering today is accepted');
reset role;
select ok((select status = 'active' and grace_ends_at is null and current_period_end = '2027-01-01 00:00-04'
  from public.subscriptions where id = 'c3900000-0000-0000-0000-000000005001'), 'a payment covering today reactivates it');

-- Activa con cobertura futura + pago histórico.
set local role authenticated;
select lives_ok($$select public.sirvo_register_subscription_payment('c3900000-0000-0000-0000-000000005002',
  25000, 'transferencia', 'historico', '2026-10-20', '2026-11-20')$$, 'an active subscription accepts a historical payment');
reset role;
select ok((select status = 'active' and current_period_end = '2026-12-20 00:00-04'
  from public.subscriptions where id = 'c3900000-0000-0000-0000-000000005002'), 'it stays active and its paid period is not shortened');

-- En prueba + pago histórico.
update public.subscriptions set status = 'trial', current_period_end = null, trial_ends_at = '2026-12-10 00:00-04'
  where id = 'c3900000-0000-0000-0000-000000005001';
set local role authenticated;
select public.sirvo_register_subscription_payment('c3900000-0000-0000-0000-000000005001', 25000, 'qr', 'previo', '2026-09-01', '2026-10-01');
reset role;
select ok((select status = 'trial' and current_period_end is null
  from public.subscriptions where id = 'c3900000-0000-0000-0000-000000005001'), 'a trial keeps its status and gets no elapsed period');

-- Baja repetida.
set local role authenticated;
set local request.jwt.claims = '{"sub":"c3900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(public.staff_deactivate('c3900000-0000-0000-0000-000000000c02'), 'c3900000-0000-0000-0000-000000000002'::uuid,
  'the first deactivation returns the Auth user');
select is(public.staff_deactivate('c3900000-0000-0000-0000-000000000c02'), 'c3900000-0000-0000-0000-000000000002'::uuid,
  'repeating it returns the same Auth user');
set local request.jwt.claims = '{"sub":"c3900000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.staff_deactivate('c3900000-0000-0000-0000-000000000c02')$$, 'P0001', 'forbidden',
  'repeating it still requires permission');
reset role;
select is((select count(*)::int from public.audit_log where action = 'deactivate_staff'
  and entity_id = 'c3900000-0000-0000-0000-000000000c02'), 1, 'the repeated deactivation is not audited again');

select * from finish();
rollback;
