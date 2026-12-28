-- Revisión funcional, bloque C3 (casos 09 y baja de personal).
-- create or replace conserva los permisos de las dos funciones.

-- 09: el cobro se registra siempre, pero solo un periodo que cubre hoy reactiva la suscripción.
create or replace function public.sirvo_register_subscription_payment(
  p_subscription_id uuid, p_amount_cents bigint, p_method text, p_reference text,
  p_period_start date, p_period_end date
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_before public.subscriptions; v_after public.subscriptions; v_local uuid; v_payment uuid; v_end timestamptz;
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
  v_end := greatest(v_before.current_period_end, p_period_end::timestamp at time zone 'America/La_Paz');
  -- Un local en prueba todavía no tiene periodo pagado: uno ya vencido no se lo asigna.
  update public.subscriptions set
    current_period_end = case when v_before.current_period_end is null and v_end <= private.now() then null else v_end end,
    status = case when v_end > private.now() then 'active' else status end,
    grace_ends_at = case when v_end > private.now() then null else grace_ends_at end,
    founder_discount_pct = case when founder_eligible and founder_ends_at is null then 15 else founder_discount_pct end,
    founder_ends_at = case when founder_eligible and founder_ends_at is null then now() + interval '12 months' else founder_ends_at end
    where id = p_subscription_id returning * into v_after;
  perform private.audit(v_local, 'sirvo_register_subscription_payment', 'subscription', p_subscription_id,
    to_jsonb(v_before), to_jsonb(v_after), null);
  return v_payment;
end; $$;

create or replace function public.staff_deactivate(p_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff := private.manageable_staff(p_id);
begin
  -- Repetible: si falló el bloqueo en Auth, el servidor necesita otra vez el usuario para reintentarlo.
  if not v_staff.active then return v_staff.auth_user_id; end if;
  update public.staff set active = false where id = p_id;
  -- Sin esto sus mesas abiertas quedan sin nadie que reciba llamados, pedidos ni platos listos.
  update public.table_sessions s set assigned_staff_id = private.pick_session_staff(s.local_id,
      (select t.zone_id from public.tables t where t.id = s.table_id))
  where s.assigned_staff_id = p_id and s.status = 'open';
  update public.shifts set ended_at = now() where staff_id = p_id and ended_at is null;
  delete from public.push_subscriptions where staff_id = p_id;
  perform private.audit(v_staff.local_id, 'deactivate_staff', 'staff', p_id,
    jsonb_build_object('active', true), jsonb_build_object('active', false), null);
  return v_staff.auth_user_id;
end;
$$;
