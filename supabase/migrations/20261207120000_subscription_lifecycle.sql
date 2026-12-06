-- SCRUM-39/F6.3: ciclo de la suscripción y limpieza diaria.
-- RN-03 los jobs leen private.now(); las pruebas fijan `set local sirvo.fake_now = '...'`.
-- Las bajas de plan y la expiración Fundador siguen en private.apply_due_sirvo_plan_changes()
-- (job 'sirvo-apply-plan-changes', cada minuto): aquí solo pasa a leer private.now(), sin duplicar la tarea.

-- nullif: tras un `set local` el parámetro queda definido como '' en la sesión.
create function private.now() returns timestamptz
language sql stable set search_path = ''
as $$
  select coalesce(nullif(current_setting('sirvo.fake_now', true), '')::timestamptz, pg_catalog.now());
$$;

-- Local de la suscripción: el propio, o el primero de la organización (D16, un local por organización en el MVP).
create function private.subscription_local(p_sub public.subscriptions) returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.locals where
    (p_sub.payer_type = 'org' and org_id = p_sub.payer_id)
    or (p_sub.payer_type = 'local' and id = p_sub.payer_id)
  order by created_at, id limit 1;
$$;

-- D16: la primera day_close_time del local que cae a 7 días o más del vencimiento.
create function private.grace_end(p_local uuid, p_expired_at timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_min timestamptz := p_expired_at + interval '7 days';
  v_close timestamptz := private.business_day_start(p_local, v_min);
begin
  if v_close < v_min then v_close := private.business_day_start(p_local, v_min + interval '1 day'); end if;
  return v_close;
end;
$$;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'mesa_abierta', 'por_confirmar', 'listo', 'llamado', 'retiro_vencido', 'alergeno_rechazado', 'suscripcion'
));

-- Cada hora. Idempotente: cada transición filtra por el estado de origen, y el aviso sale en la misma transición.
create function private.job_subscription_cycle() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_now timestamptz := private.now();
  v_before public.subscriptions;
  v_after public.subscriptions;
  v_local uuid;
  v_tz text;
  v_expired timestamptz;
begin
  -- RN-01 cancelación al fin de periodo: no pasa por gracia.
  for v_before in select * from public.subscriptions
    where cancel_at_period_end and status in ('trial', 'active', 'grace')
      and (case status when 'trial' then trial_ends_at when 'active' then current_period_end
           else coalesce(current_period_end, trial_ends_at) end) <= v_now
    for update
  loop
    v_local := private.subscription_local(v_before);
    if v_local is null then raise exception 'Subscription has no local'; end if;
    update public.subscriptions set status = 'canceled', grace_ends_at = null
      where id = v_before.id returning * into v_after;
    perform private.audit(v_local, 'subscription_canceled', 'subscription', v_before.id,
      to_jsonb(v_before), to_jsonb(v_after), null);
  end loop;

  -- trial/active vencida → grace con grace_ends_at (D16) y un aviso a cada dueño activo.
  for v_before in select * from public.subscriptions
    where (status = 'trial' and trial_ends_at <= v_now) or (status = 'active' and current_period_end <= v_now)
    for update
  loop
    v_local := private.subscription_local(v_before);
    if v_local is null then raise exception 'Subscription has no local'; end if;
    v_expired := case v_before.status when 'trial' then v_before.trial_ends_at else v_before.current_period_end end;
    update public.subscriptions set status = 'grace', grace_ends_at = private.grace_end(v_local, v_expired)
      where id = v_before.id returning * into v_after;
    perform private.audit(v_local, 'subscription_grace', 'subscription', v_before.id,
      to_jsonb(v_before), to_jsonb(v_after), null);
    select timezone into v_tz from public.locals where id = v_local;
    perform private.notify(v_local, s.id, 'suscripcion', 'Tu suscripción venció',
      'Se pausará el ' || to_char(v_after.grace_ends_at at time zone v_tz, 'DD/MM/YYYY')
        || ' a las ' || to_char(v_after.grace_ends_at at time zone v_tz, 'HH24:MI')
        || '. Registra el pago para seguir operando.',
      '/admin')
    from public.staff s join public.staff_roles r on r.staff_id = s.id and r.local_id = s.local_id
    where s.local_id = v_local and s.active and r.role = 'dueno';
  end loop;

  -- RN-02 grace en su cierre efectivo → paused.
  for v_before in select * from public.subscriptions
    where status = 'grace' and grace_ends_at <= v_now for update
  loop
    v_local := private.subscription_local(v_before);
    if v_local is null then raise exception 'Subscription has no local'; end if;
    update public.subscriptions set status = 'paused' where id = v_before.id returning * into v_after;
    perform private.audit(v_local, 'subscription_paused', 'subscription', v_before.id,
      to_jsonb(v_before), to_jsonb(v_after), null);
  end loop;
end;
$$;

-- Misma lógica que en SCRUM-13; solo cambia now() por private.now() (RN-03).
create or replace function private.apply_due_sirvo_plan_changes() returns void
language plpgsql security definer set search_path = '' as $$
declare v_before public.subscriptions; v_after public.subscriptions; v_old_key text; v_local uuid; v_now timestamptz := private.now();
begin
  for v_before in select * from public.subscriptions
    where pending_plan_id is not null and pending_plan_effective_at <= v_now for update
  loop
    select key into v_old_key from public.plans where id = v_before.plan_id;
    v_local := private.subscription_local(v_before);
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
    where founder_eligible and founder_ends_at is not null and founder_ends_at <= v_now for update
  loop
    v_local := private.subscription_local(v_before);
    if v_local is null then raise exception 'Subscription has no local'; end if;
    update public.subscriptions set founder_eligible = false, founder_discount_pct = null, founder_ends_at = null
      where id = v_before.id returning * into v_after;
    perform private.audit(v_local, 'sirvo_expire_founder', 'subscription', v_before.id,
      to_jsonb(v_before), to_jsonb(v_after), null);
  end loop;
end; $$;

-- RN-04 diaria. Borra solo anónimos sin actividad en más de 30 días, que no son personal ni están en una mesa abierta
-- (session_devices cae en cascada). Los pedidos guardan device_uid sin FK y se conservan.
create function private.job_cleanup() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_cutoff timestamptz := private.now() - interval '30 days';
begin
  delete from auth.users u
  where u.is_anonymous
    and greatest(u.created_at, u.last_sign_in_at) < v_cutoff
    and not exists (select 1 from public.staff s where s.auth_user_id = u.id)
    and not exists (
      select 1 from public.session_devices d join public.table_sessions t on t.id = d.session_id
      where d.device_uid = u.id and t.status = 'open');

  delete from public.cart_items c
  using public.table_sessions t
  where t.id = c.session_id and t.status = 'closed';
end;
$$;

-- CA-05: estado para el aviso de /admin (dueño y encargado; RLS de subscriptions solo deja leer al dueño).
create function public.admin_subscription_status(p_local uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_sub public.subscriptions;
begin
  if not private.has_role(p_local, array['dueno', 'encargado']) then perform private.fail('forbidden'); end if;
  v_sub := private.local_subscription(p_local);
  return jsonb_build_object(
    'status', v_sub.status,
    'expired_at', case v_sub.status when 'trial' then v_sub.trial_ends_at else coalesce(v_sub.current_period_end, v_sub.trial_ends_at) end,
    'grace_ends_at', v_sub.grace_ends_at,
    'timezone', (select timezone from public.locals where id = p_local));
end;
$$;

revoke all on function private.now(), private.subscription_local(public.subscriptions), private.grace_end(uuid, timestamptz),
  private.job_subscription_cycle(), private.apply_due_sirvo_plan_changes(), private.job_cleanup()
  from public, anon, authenticated;
revoke all on function public.admin_subscription_status(uuid) from public, anon;
grant execute on function public.admin_subscription_status(uuid) to authenticated;

-- Programación idempotente: si el job ya existe, se reemplaza.
select cron.unschedule(jobid) from cron.job where jobname in ('sirvo-subscription-cycle', 'sirvo-cleanup');
select cron.schedule('sirvo-subscription-cycle', '0 * * * *', 'select private.job_subscription_cycle()');
-- 08:30 UTC = 04:30 en La Paz, después del cierre por defecto.
select cron.schedule('sirvo-cleanup', '30 8 * * *', 'select private.job_cleanup()');
