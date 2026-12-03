-- Precios confirmados: anual = doce mensualidades con 12 % de descuento.
update public.plans set monthly_price_cents = case key
  when 'entrada' then 25000 when 'principal' then 40000 when 'banquete' then 55000 end,
  annual_price_cents = case key
  when 'entrada' then 264000 when 'principal' then 422400 when 'banquete' then 580800 end
where key in ('entrada', 'principal', 'banquete');

-- SCRUM-13: onboarding and subscription operations run with the caller's JWT.
alter table public.staff add column must_change_password boolean not null default false;
-- La clave temporal no habilita permisos de personal hasta que se haya cambiado.
create or replace function private.current_staff_id(p_local uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.staff s
  where s.local_id = p_local and s.auth_user_id = (select auth.uid())
    and s.active and not s.must_change_password;
$$;
alter table public.subscriptions add column founder_eligible boolean not null default false;
alter table public.subscriptions add column pending_plan_effective_at timestamptz;

create function public.sirvo_create_tenant(
  p_org_name text, p_local_name text, p_slug text, p_owner_name text,
  p_owner_phone text, p_auth_user_id uuid, p_plan_id uuid, p_period text,
  p_founder boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_local uuid; v_staff uuid; v_sub uuid; v_code text; v_attempt integer := 0;
begin
  if not private.is_sirvo_admin() then perform private.fail('forbidden'); end if;
  if coalesce(length(btrim(p_org_name)), 0) not between 1 and 120
     or coalesce(length(btrim(p_local_name)), 0) not between 1 and 120
     or coalesce(length(btrim(p_owner_name)), 0) not between 1 and 120
     or p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 80
     or p_owner_phone is null or p_owner_phone !~ '^[0-9]{8}$'
     or p_period is null or p_period not in ('mensual', 'anual') or p_founder is null
     or not exists (select 1 from public.plans where id = p_plan_id and active)
     or not exists (select 1 from auth.users where id = p_auth_user_id)
  then perform private.fail('invalid_state'); end if;

  insert into public.organizations(name) values (btrim(p_org_name)) returning id into v_org;
  -- Unique violations on staff_code alone are retried; other conflicts are preserved.
  loop
    v_attempt := v_attempt + 1;
    if v_attempt > 20 then raise exception 'Unable to allocate staff code'; end if;
    v_code := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 6));
    begin
      insert into public.locals(org_id, name, slug, staff_code)
      values (v_org, btrim(p_local_name), p_slug, v_code) returning id into v_local;
      exit;
    exception when unique_violation then
      if not exists (select 1 from public.locals where staff_code = v_code) then raise; end if;
    end;
  end loop;
  insert into public.staff(local_id, name, phone, auth_user_id, login_kind, pin_must_change, must_change_password)
    values (v_local, btrim(p_owner_name), p_owner_phone, p_auth_user_id, 'email', false, true) returning id into v_staff;
  insert into public.staff_roles(local_id, staff_id, role) values (v_local, v_staff, 'dueno');
  insert into public.subscriptions(payer_type, payer_id, plan_id, period, status, trial_ends_at, founder_eligible)
    values ('org', v_org, p_plan_id, p_period, 'trial', now() + interval '14 days', p_founder)
    returning id into v_sub;
  perform private.audit(v_local, 'sirvo_create_tenant', 'subscription', v_sub, null,
    jsonb_build_object('plan_id', p_plan_id, 'period', p_period, 'founder_eligible', p_founder), null);
  return v_sub;
end; $$;

create function public.sirvo_register_subscription_payment(
  p_subscription_id uuid, p_amount_cents bigint, p_method text, p_reference text,
  p_period_start date, p_period_end date
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_before public.subscriptions; v_after public.subscriptions; v_local uuid; v_payment uuid;
begin
  if not private.is_sirvo_admin() then perform private.fail('forbidden'); end if;
  if p_amount_cents is null or p_amount_cents <= 0 or p_method is null
     or p_method not in ('qr', 'transferencia') or p_period_start is null or p_period_end is null
     or p_period_end <= p_period_start or length(coalesce(p_reference, '')) > 200
  then perform private.fail('invalid_state'); end if;
  select * into v_before from public.subscriptions where id = p_subscription_id for update;
  if not found then perform private.fail('not_found'); end if;
  if exists (select 1 from public.subscription_payments where subscription_id = p_subscription_id
    and period_start = p_period_start and period_end = p_period_end) then
    perform private.fail('invalid_state');
  end if;
  select id into v_local from public.locals where
    (v_before.payer_type = 'org' and org_id = v_before.payer_id)
    or (v_before.payer_type = 'local' and id = v_before.payer_id)
    order by created_at, id limit 1;
  if v_local is null then perform private.fail('invalid_state'); end if;
  insert into public.subscription_payments(subscription_id, amount_cents, method, reference, period_start, period_end, registered_by)
    values (p_subscription_id, p_amount_cents, p_method, nullif(btrim(p_reference), ''), p_period_start, p_period_end, auth.uid())
    returning id into v_payment;
  update public.subscriptions set status = 'active', current_period_end = greatest(v_before.current_period_end, p_period_end::timestamp at time zone 'America/La_Paz'),
    grace_ends_at = null,
    founder_discount_pct = case when founder_eligible and founder_ends_at is null then 15 else founder_discount_pct end,
    founder_ends_at = case when founder_eligible and founder_ends_at is null then now() + interval '12 months' else founder_ends_at end
    where id = p_subscription_id returning * into v_after;
  perform private.audit(v_local, 'sirvo_register_subscription_payment', 'subscription', p_subscription_id,
    to_jsonb(v_before), to_jsonb(v_after), null);
  return v_payment;
end; $$;

create function public.sirvo_change_plan(p_subscription_id uuid, p_plan_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_before public.subscriptions; v_after public.subscriptions; v_old text; v_new text; v_local uuid;
begin
  if not private.is_sirvo_admin() then perform private.fail('forbidden'); end if;
  select * into v_before from public.subscriptions where id = p_subscription_id for update;
  if not found then perform private.fail('not_found'); end if;
  select key into v_old from public.plans where id = v_before.plan_id;
  select key into v_new from public.plans where id = p_plan_id and active;
  if v_new is null then perform private.fail('invalid_state'); end if;
  select id into v_local from public.locals where
    (v_before.payer_type = 'org' and org_id = v_before.payer_id)
    or (v_before.payer_type = 'local' and id = v_before.payer_id)
    order by created_at, id limit 1;
  if v_local is null then perform private.fail('invalid_state'); end if;
  if array_position(array['entrada','principal','banquete'], v_new) < array_position(array['entrada','principal','banquete'], v_old) then
    if coalesce(v_before.current_period_end, v_before.trial_ends_at) is null then perform private.fail('invalid_state'); end if;
    update public.subscriptions set pending_plan_id = p_plan_id,
      pending_plan_effective_at = coalesce(v_before.pending_plan_effective_at, v_before.current_period_end, v_before.trial_ends_at)
      where id = p_subscription_id returning * into v_after;
  else
    update public.subscriptions set plan_id = p_plan_id, pending_plan_id = null, pending_plan_effective_at = null
      where id = p_subscription_id returning * into v_after;
  end if;
  perform private.audit(v_local, 'sirvo_change_plan', 'subscription', p_subscription_id,
    to_jsonb(v_before), to_jsonb(v_after), null);
end; $$;

revoke all on function public.sirvo_create_tenant(text,text,text,text,text,uuid,uuid,text,boolean),
  public.sirvo_register_subscription_payment(uuid,bigint,text,text,date,date),
  public.sirvo_change_plan(uuid,uuid) from public, anon;
grant execute on function public.sirvo_create_tenant(text,text,text,text,text,uuid,uuid,text,boolean),
  public.sirvo_register_subscription_payment(uuid,bigint,text,text,date,date),
  public.sirvo_change_plan(uuid,uuid) to authenticated;

-- F6.3 will extend the subscription lifecycle; until then, apply pending plan
-- changes at their existing period boundary and retain an audit trail.
create function private.apply_due_sirvo_plan_changes() returns void
language plpgsql security definer set search_path = '' as $$
declare v_before public.subscriptions; v_after public.subscriptions; v_old_key text; v_local uuid;
begin
  for v_before in select * from public.subscriptions
    where pending_plan_id is not null and pending_plan_effective_at <= now() for update
  loop
    select key into v_old_key from public.plans where id = v_before.plan_id;
    select id into v_local from public.locals where
      (v_before.payer_type = 'org' and org_id = v_before.payer_id)
      or (v_before.payer_type = 'local' and id = v_before.payer_id)
      order by created_at, id limit 1;
    if v_local is null then raise exception 'Subscription has no local'; end if;
    update public.subscriptions set plan_id = v_before.pending_plan_id, pending_plan_id = null, pending_plan_effective_at = null,
      founder_eligible = case when v_old_key = 'banquete' then false else founder_eligible end,
      founder_discount_pct = case when v_old_key = 'banquete' then null else founder_discount_pct end,
      founder_ends_at = case when v_old_key = 'banquete' then null else founder_ends_at end
      where id = v_before.id returning * into v_after;
    perform private.audit(v_local, 'sirvo_apply_plan_change', 'subscription', v_before.id,
      to_jsonb(v_before), to_jsonb(v_after), null);
  end loop;
  for v_before in select * from public.subscriptions
    where founder_eligible and founder_ends_at is not null and founder_ends_at <= now() for update
  loop
    select id into v_local from public.locals where
      (v_before.payer_type = 'org' and org_id = v_before.payer_id)
      or (v_before.payer_type = 'local' and id = v_before.payer_id)
      order by created_at, id limit 1;
    if v_local is null then raise exception 'Subscription has no local'; end if;
    update public.subscriptions set founder_eligible = false, founder_discount_pct = null, founder_ends_at = null
      where id = v_before.id returning * into v_after;
    perform private.audit(v_local, 'sirvo_expire_founder', 'subscription', v_before.id,
      to_jsonb(v_before), to_jsonb(v_after), null);
  end loop;
end; $$;
revoke all on function private.apply_due_sirvo_plan_changes() from public, anon, authenticated;
select cron.schedule('sirvo-apply-plan-changes', '* * * * *', 'select private.apply_due_sirvo_plan_changes()');
