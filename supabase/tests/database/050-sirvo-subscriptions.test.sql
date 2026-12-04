begin;
select plan(21);
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('11000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'admin13@example.invalid', false),
  ('11000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'owner13@example.invalid', false),
  ('11000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'other13@example.invalid', false);
insert into public.sirvo_admins(user_id) values ('11000000-0000-0000-0000-000000000001');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.sirvo_create_tenant('O','L','l','D','70000000',null,null,'mensual',false)$$,
  'P0001', 'forbidden', 'non-admin cannot create a tenant');
select throws_ok($$select public.sirvo_register_subscription_payment(null,100,'qr',null,current_date,current_date+1)$$,
  'P0001', 'forbidden', 'non-admin cannot register a payment');
select throws_ok($$select public.sirvo_change_plan(null,null)$$,
  'P0001', 'forbidden', 'non-admin cannot change a plan');

set local request.jwt.claims = '{"sub":"11000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.sirvo_create_tenant('Organización 13','Local 13','local-13','Dueño','70000000',
  '11000000-0000-0000-0000-000000000002',(select id from public.plans where key='banquete'),'mensual',true)$$,
  'admin can create a complete tenant');
reset role;
select ok(exists(select 1 from public.subscriptions s join public.organizations o on o.id=s.payer_id
  join public.locals l on l.org_id=o.id join public.staff st on st.local_id=l.id
  join public.staff_roles r on r.staff_id=st.id and r.role='dueno'
  where o.name='Organización 13' and s.status='trial' and s.trial_ends_at=now()+interval '14 days'
    and s.founder_eligible and s.founder_discount_pct is null
    and st.auth_user_id='11000000-0000-0000-0000-000000000002'), 'trial, local and owner created together');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is(private.current_staff_id((select id from public.locals where slug='local-13')), null::uuid,
  'owner with temporary password has no operational role');
set local request.jwt.claims = '{"sub":"11000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.sirvo_create_tenant('Fallida','Local','local-13','Dueño','70000000',
  '11000000-0000-0000-0000-000000000002',(select id from public.plans where key='entrada'),'mensual',false)$$,
  '23505', null, 'duplicate slug rejects the transaction');
select is((select count(*) from public.organizations where name='Fallida'),0::bigint,'failed creation leaves no organization');
select lives_ok($$select public.sirvo_register_subscription_payment(
  (select s.id from public.subscriptions s join public.organizations o on o.id=s.payer_id where o.name='Organización 13'),
  55000,'qr','referencia',current_date,current_date+30)$$, 'payment is registered');
select ok(exists(select 1 from public.subscriptions s join public.organizations o on o.id=s.payer_id
  where o.name='Organización 13' and s.status='active' and s.grace_ends_at is null
  and s.founder_discount_pct=15 and s.founder_ends_at=now()+interval '12 months'),
  'first payment starts the 15 percent benefit for twelve months');
select throws_ok($$select public.sirvo_register_subscription_payment(
  (select s.id from public.subscriptions s join public.organizations o on o.id=s.payer_id where o.name='Organización 13'),
  55000,'qr','duplicado',current_date,current_date+30)$$, 'P0001', 'invalid_state', 'duplicate payment period is rejected');
select lives_ok($$select public.sirvo_register_subscription_payment(
  (select s.id from public.subscriptions s join public.organizations o on o.id=s.payer_id where o.name='Organización 13'),
  55000,'qr','anterior',current_date-30,current_date)$$, 'a historical payment can be recorded');
select ok(exists(select 1 from public.subscriptions s join public.organizations o on o.id=s.payer_id
  where o.name='Organización 13' and s.current_period_end=(current_date+30)::timestamp at time zone 'America/La_Paz'),
  'historical payment does not shorten the paid period');
select lives_ok($$select public.sirvo_change_plan(
  (select s.id from public.subscriptions s join public.organizations o on o.id=s.payer_id where o.name='Organización 13'),
  (select id from public.plans where key='entrada'))$$, 'downgrade is scheduled');
select ok(exists(select 1 from public.subscriptions s join public.organizations o on o.id=s.payer_id
  join public.plans current_plan on current_plan.id=s.plan_id join public.plans pending on pending.id=s.pending_plan_id
  where o.name='Organización 13' and current_plan.key='banquete' and pending.key='entrada'
    and s.founder_discount_pct=15), 'downgrade preserves current plan and founder benefit');
reset role;
select ok(exists(select 1 from public.audit_log where action='sirvo_register_subscription_payment'), 'payment is audited');
update public.subscriptions set pending_plan_effective_at = now() where pending_plan_id is not null;
select lives_ok($$select private.apply_due_sirvo_plan_changes()$$, 'scheduled downgrade applies after its boundary');
select ok(exists(select 1 from public.subscriptions s join public.organizations o on o.id=s.payer_id
  join public.plans p on p.id=s.plan_id where o.name='Organización 13' and p.key='entrada'
  and s.pending_plan_id is null and s.founder_discount_pct is null and s.founder_ends_at is null
  and not s.founder_eligible), 'effective departure from Banquete removes founder data');
select ok((select monthly_price_cents = 25000 and annual_price_cents = 264000 from public.plans where key='entrada')
  and (select monthly_price_cents = 40000 and annual_price_cents = 422400 from public.plans where key='principal')
  and (select monthly_price_cents = 55000 and annual_price_cents = 580800 from public.plans where key='banquete'),
  'plan prices reflect monthly amounts and the 12 percent annual discount');
update public.subscriptions set founder_eligible=true, founder_discount_pct=15, founder_ends_at=now()-interval '1 second'
  where id=(select s.id from public.subscriptions s join public.organizations o on o.id=s.payer_id where o.name='Organización 13');
select lives_ok($$select private.apply_due_sirvo_plan_changes()$$, 'expired founder benefit is processed');
select ok(exists(select 1 from public.subscriptions s join public.organizations o on o.id=s.payer_id
  where o.name='Organización 13' and not s.founder_eligible and s.founder_discount_pct is null and s.founder_ends_at is null),
  'founder benefit expires after twelve months');
select * from finish();
rollback;
