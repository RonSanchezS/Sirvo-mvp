create function private.fail(code text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = code;
end;
$$;

create function private.current_staff_id(p_local uuid) returns uuid
language sql stable security definer set search_path = ''
as $$
  select s.id
  from public.staff s
  where s.local_id = p_local and s.auth_user_id = (select auth.uid()) and s.active;
$$;

create function private.has_role(p_local uuid, p_roles text[]) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles r
    where r.local_id = p_local
      and r.staff_id = private.current_staff_id(p_local)
      and r.role = any (p_roles)
  );
$$;

create function private.require_role(p_local uuid, p_roles text[]) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.fail('not_authenticated');
  end if;
  if not private.has_role(p_local, p_roles) then
    perform private.fail('forbidden');
  end if;
end;
$$;

create function private.is_anonymous() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

create function private.is_session_device(p_session uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.session_devices d
    where d.session_id = p_session and d.device_uid = (select auth.uid())
  );
$$;

create function private.is_sirvo_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.sirvo_admins a where a.user_id = (select auth.uid())
  );
$$;

create function private.business_day_start(p_local uuid, p_at timestamptz default now())
returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select (
    date_trunc('day', (p_at at time zone l.timezone) - (l.day_close_time - time '00:00'))
    + (l.day_close_time - time '00:00')
  ) at time zone l.timezone
  from public.locals l where l.id = p_local;
$$;

create function private.local_subscription(p_local uuid) returns public.subscriptions
language sql stable security definer set search_path = ''
as $$
  select s.*
  from public.locals l
  join public.subscriptions s on
    (s.payer_type = 'local' and s.payer_id = l.id)
    or (s.payer_type = 'org' and s.payer_id = l.org_id)
  where l.id = p_local
  order by case s.payer_type when 'local' then 0 else 1 end
  limit 1;
$$;

create function private.can_take_orders(p_local uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((private.local_subscription(p_local)).status in ('trial', 'active', 'grace'), false);
$$;

create function private.require_writable(p_local uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.can_take_orders(p_local) then
    perform private.fail('read_only');
  end if;
end;
$$;

create function private.local_writable(p_local uuid) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_writable(p_local);
  return true;
end;
$$;

create function private.has_feature(p_local uuid, p_key text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.plan_features f
    where f.plan_id = (private.local_subscription(p_local)).plan_id and f.feature_key = p_key
  );
$$;

create function private.audit(
  p_local uuid, p_action text, p_entity text, p_entity_id uuid,
  p_before jsonb, p_after jsonb, p_reason text
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.audit_log (
    local_id, actor_user_id, actor_staff_id, action, entity, entity_id, before, after, reason
  ) values (
    p_local, auth.uid(), private.current_staff_id(p_local), p_action, p_entity,
    p_entity_id, p_before, p_after, p_reason
  );
$$;

create function private.session_balance(p_session uuid) returns bigint
language sql stable security definer set search_path = ''
as $$
  select (
    coalesce((
      select sum(i.unit_price_cents * i.qty)
      from public.order_items i
      where i.local_id = s.local_id and i.session_id = s.id
        and i.state not in ('anulado', 'rechazado')
    ), 0)
    - coalesce((
      select sum(case p.kind when 'payment' then p.amount_cents else -p.amount_cents end)
      from public.payments p
      where p.local_id = s.local_id and p.session_id = s.id
    ), 0)
  )::bigint
  from public.table_sessions s where s.id = p_session;
$$;

create function private.try_close_session(p_session uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_local_id uuid;
begin
  select s.local_id into v_local_id
  from public.table_sessions s
  where s.id = p_session and s.status = 'open'
  for update;

  if found
    and private.session_balance(p_session) = 0
    and not exists (
      select 1 from public.order_items i
      where i.local_id = v_local_id and i.session_id = p_session
        and i.state in ('nuevo', 'preparando', 'listo')
    )
    and not exists (
      select 1 from public.orders o
      where o.local_id = v_local_id and o.session_id = p_session
        and o.status = 'pending_confirmation'
    )
  then
    update public.table_sessions
      set status = 'closed', closed_at = now()
      where id = p_session;
  end if;
end;
$$;

create function private.notify(
  p_local uuid, p_staff_id uuid, p_kind text, p_title text, p_body text, p_url text
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.notifications (local_id, staff_id, kind, title, body, url)
  values (p_local, p_staff_id, p_kind, p_title, p_body, p_url);
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_staff_id(uuid), private.has_role(uuid, text[]),
  private.is_anonymous(), private.is_session_device(uuid), private.is_sirvo_admin() to authenticated;
