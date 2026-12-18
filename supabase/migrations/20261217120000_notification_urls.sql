-- Los avisos del mesero llevan a su origen: la URL abre el detalle de la mesa (sesión) que los generó.
-- Antes todos apuntaban a /mesero y la notificación solo enfocaba la app.
-- Mismo cuerpo que las versiones anteriores; solo cambia la URL que se pasa a private.notify.
-- /mesero?sesion=<id> sigue a la sesión aunque se traslade de mesa (D12).

create or replace function public.join_table(p_token text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_table public.tables;
  v_local public.locals;
  v_via text;
  v_session public.table_sessions;
  v_staff uuid;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;

  select * into v_table from public.tables where (qr_token = p_token or nfc_token = p_token) and active;
  if not found then perform private.fail('not_found'); end if;
  select * into v_local from public.locals where id = v_table.local_id and active;
  if not found then perform private.fail('not_found'); end if;
  if not private.is_anonymous() and private.current_staff_id(v_local.id) is null then
    perform private.fail('forbidden');
  end if;
  v_via := case when v_table.qr_token = p_token then 'qr' else 'nfc' end;

  select * into v_session from public.table_sessions where table_id = v_table.id and status = 'open';
  if not found then
    v_staff := private.pick_session_staff(v_local.id, v_table.zone_id);
    -- El índice único parcial decide la carrera: si otro dispositivo llegó antes, se lee su sesión.
    insert into public.table_sessions (local_id, table_id, status, opened_via, assigned_staff_id)
    values (v_local.id, v_table.id, 'open', v_via, v_staff)
    on conflict (table_id) where status = 'open' do nothing
    returning * into v_session;
    if found then
      if v_staff is not null then
        perform private.notify(v_local.id, v_staff, 'mesa_abierta', 'Mesa ' || v_table.number || ' abierta',
          'Un comensal abrió la mesa.', '/mesero?sesion=' || v_session.id);
      end if;
    else
      select * into v_session from public.table_sessions where table_id = v_table.id and status = 'open';
    end if;
  end if;

  insert into public.session_devices (local_id, session_id, device_uid)
  values (v_local.id, v_session.id, auth.uid())
  on conflict do nothing;

  return jsonb_build_object(
    'session_id', v_session.id,
    'local_id', v_local.id,
    'local_name', v_local.name,
    'table_number', v_table.number,
    'opened_via', v_session.opened_via,
    'can_order', private.can_take_orders(v_local.id),
    'needs_first_confirmation', not v_session.first_order_confirmed);
end;
$$;


create or replace function public.submit_order(p_session uuid, p_idempotency_key uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_local uuid;
  v_session public.table_sessions;
  v_status text;
  v_dish uuid;
  v_qty integer;
  v_number integer;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  if p_idempotency_key is null then perform private.fail('invalid_state'); end if;

  -- Serializa los reintentos concurrentes de la misma clave: el segundo ve el pedido del primero.
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key::text, 0));
  select * into v_order from public.orders where idempotency_key = p_idempotency_key;
  if found then
    if v_order.device_uid is distinct from auth.uid() or v_order.session_id <> p_session then
      perform private.fail('forbidden');
    end if;
    return jsonb_build_object('order_id', v_order.id, 'status', v_order.status);
  end if;

  select * into v_session from public.table_sessions where id = p_session and status = 'open';
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;
  v_local := v_session.local_id;
  if (private.local_subscription(v_local)).status = 'paused' then perform private.fail('subscription_paused'); end if;
  perform private.require_writable(v_local);

  perform 1 from public.cart_items where session_id = p_session and device_uid = auth.uid() for update;
  if not found then perform private.fail('invalid_state'); end if;

  -- Revalida los vencidos por plato (en orden, sin bloqueos cruzados). Las reservas vigentes ya cuentan como propias.
  for v_dish, v_qty in
    select ci.dish_id, sum(ci.qty)::integer from public.cart_items ci
    where ci.session_id = p_session and ci.device_uid = auth.uid() and ci.reserved_until <= now()
    group by ci.dish_id order by ci.dish_id
  loop
    perform 1 from public.dishes where id = v_dish for update;
    if not private.cart_fits(v_dish, v_qty, null) then perform private.fail('cart_expired'); end if;
  end loop;

  v_status := case
    when (select l.order_mode from public.locals l where l.id = v_local) = 'aprobacion'
      or (v_session.opened_via = 'qr' and not v_session.first_order_confirmed) then 'pending_confirmation'
    else 'sent' end;

  insert into public.orders (local_id, session_id, device_uid, source, status, idempotency_key, sent_at)
  values (v_local, p_session, auth.uid(), v_session.opened_via, v_status, p_idempotency_key,
    case when v_status = 'sent' then now() end)
  on conflict (idempotency_key) do nothing
  returning * into v_order;
  if not found then
    select * into v_order from public.orders where idempotency_key = p_idempotency_key;
    return jsonb_build_object('order_id', v_order.id, 'status', v_order.status);
  end if;

  insert into public.order_items (local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients,
    extras, unit_price_cents, notes, allergens, allergy_note, state)
  select ci.local_id, ci.session_id, v_order.id, ci.dish_id, d.name, p.name,
    array(select i.name from public.dish_ingredients i where i.id = any (ci.removed_ingredient_ids) order by i.name),
    coalesce((select jsonb_agg(jsonb_build_object('name', e.name, 'price_cents', e.price_cents) order by e.name)
      from public.dish_extras e where e.id = any (ci.extra_ids)), '[]'::jsonb),
    ci.unit_price_cents, ci.notes, ci.allergens, ci.allergy_note, 'nuevo'
  from public.cart_items ci
  join public.dishes d on d.id = ci.dish_id
  join public.dish_portions p on p.id = ci.portion_id
  cross join generate_series(1, ci.qty)
  where ci.session_id = p_session and ci.device_uid = auth.uid();

  delete from public.cart_items where session_id = p_session and device_uid = auth.uid();

  -- Si queda sent, el trigger de pedidos avisa al KDS (F1.7).
  if v_status = 'pending_confirmation' and v_session.assigned_staff_id is not null then
    select t.number into v_number from public.tables t where t.id = v_session.table_id;
    perform private.notify(v_local, v_session.assigned_staff_id, 'por_confirmar', 'Mesa ' || v_number || ': pedido por confirmar',
      'Un comensal envió un pedido que espera tu confirmación.', '/mesero?sesion=' || v_session.id);
  end if;
  return jsonb_build_object('order_id', v_order.id, 'status', v_order.status);
end;
$$;


create or replace function public.set_item_state(p_item uuid, p_to text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.order_items;
  v_session public.table_sessions;
  v_number integer;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;

  select * into v_item from public.order_items where id = p_item for update;
  if not found or not private.has_role(v_item.local_id, array['cocina', 'encargado', 'dueno', 'mesero']) then
    perform private.fail('forbidden');
  end if;
  if p_to is distinct from 'listo' and not private.has_role(v_item.local_id, array['cocina', 'encargado', 'dueno']) then
    perform private.fail('forbidden');
  end if;
  if (private.local_subscription(v_item.local_id)).status = 'paused' then perform private.fail('subscription_paused'); end if;
  if p_to is null or p_to not in ('nuevo', 'preparando', 'listo')
    or not exists (select 1 from public.orders o where o.id = v_item.order_id and o.status = 'sent') then
    perform private.fail('invalid_state');
  end if;

  if v_item.state = p_to then
    return jsonb_build_object('item_id', v_item.id, 'state', v_item.state, 'changed', false);
  end if;
  if not (v_item.state || '>' || p_to in ('nuevo>preparando', 'preparando>listo')
    or (v_item.state || '>' || p_to in ('preparando>nuevo', 'listo>preparando') and v_item.previous_state = p_to)) then
    perform private.fail('invalid_state');
  end if;

  -- Al deshacer se borra la marca del estado que se abandona; listo siempre arranca sin vencimiento ni reaviso.
  update public.order_items set
    state = p_to,
    previous_state = v_item.state,
    preparing_at = case when p_to = 'nuevo' then null when v_item.state = 'nuevo' then now() else preparing_at end,
    ready_at = case when p_to = 'listo' then now() end,
    ready_overdue = false,
    last_reminded_at = null
  where id = v_item.id;

  if p_to = 'listo' then
    select * into v_session from public.table_sessions where id = v_item.session_id;
    if v_session.assigned_staff_id is not null then
      select t.number into v_number from public.tables t where t.id = v_session.table_id;
      perform private.notify(v_item.local_id, v_session.assigned_staff_id, 'listo',
        'Mesa ' || v_number || ': ' || v_item.dish_name || ' listo', 'Retíralo en cocina.', '/mesero?sesion=' || v_item.session_id);
    end if;
  end if;
  return jsonb_build_object('item_id', v_item.id, 'state', p_to, 'changed', true);
end;
$$;


create or replace function public.reject_item_allergen(p_item uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.order_items;
  v_session public.table_sessions;
  v_number integer;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;

  select * into v_item from public.order_items where id = p_item for update;
  if not found or not private.has_role(v_item.local_id, array['cocina', 'encargado', 'dueno']) then
    perform private.fail('forbidden');
  end if;
  if (private.local_subscription(v_item.local_id)).status = 'paused' then perform private.fail('subscription_paused'); end if;
  if not exists (select 1 from public.orders o where o.id = v_item.order_id and o.status = 'sent') then
    perform private.fail('invalid_state');
  end if;
  if v_item.state = 'rechazado' then
    return jsonb_build_object('item_id', v_item.id, 'state', v_item.state, 'changed', false);
  end if;
  if v_item.state not in ('nuevo', 'preparando') then perform private.fail('invalid_state'); end if;

  update public.order_items set
    state = 'rechazado', previous_state = v_item.state, rejected_at = now(), void_reason = 'No se puede sin alérgeno'
  where id = v_item.id;
  perform private.audit(v_item.local_id, 'reject_item_allergen', 'order_items', v_item.id,
    jsonb_build_object('state', v_item.state), jsonb_build_object('state', 'rechazado'), 'No se puede sin alérgeno');

  select * into v_session from public.table_sessions where id = v_item.session_id;
  if v_session.assigned_staff_id is not null then
    select t.number into v_number from public.tables t where t.id = v_session.table_id;
    perform private.notify(v_item.local_id, v_session.assigned_staff_id, 'alergeno_rechazado',
      'Mesa ' || v_number || ': ' || v_item.dish_name || ' rechazado', 'No se puede sin alérgeno.', '/mesero?sesion=' || v_item.session_id);
  end if;
  perform private.try_close_session(v_item.session_id);
  return jsonb_build_object('item_id', v_item.id, 'state', 'rechazado', 'changed', true);
end;
$$;


create or replace function private.job_ready_timeout() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_item record;
  v_staff uuid;
  v_title text;
  v_body text;
begin
  -- El UPDATE bloquea cada fila y revalida el WHERE: dos corridas solapadas no avisan dos veces.
  for v_item in
    update public.order_items oi set ready_overdue = true, last_reminded_at = now()
    from public.locals l, public.table_sessions s, public.tables t
    where l.id = oi.local_id and s.id = oi.session_id and t.id = s.table_id
      and oi.state = 'listo'
      and oi.ready_at < now() - make_interval(mins => l.ready_timeout_min)
      and (oi.last_reminded_at is null or oi.last_reminded_at < now() - make_interval(mins => l.ready_timeout_min))
    returning oi.local_id, oi.session_id, oi.dish_name, l.ready_timeout_min, t.number as table_number
  loop
    v_title := 'Mesa ' || v_item.table_number || ': ' || v_item.dish_name || ' espera retiro';
    v_body := 'Lleva más de ' || v_item.ready_timeout_min || ' min listo. Retíralo en cocina.';
    for v_staff in
      select st.id from public.staff st
      where st.local_id = v_item.local_id and st.active
        and exists (select 1 from public.staff_roles r where r.staff_id = st.id and r.local_id = st.local_id and r.role = 'mesero')
        and exists (select 1 from public.shifts sh where sh.staff_id = st.id and sh.ended_at is null)
    loop
      perform private.notify(v_item.local_id, v_staff, 'retiro_vencido', v_title, v_body, '/mesero?sesion=' || v_item.session_id);
    end loop;
    -- FOUND queda en false si el FOR no avisó a nadie.
    if not found then
      for v_staff in
        select st.id from public.staff st
        where st.local_id = v_item.local_id and st.active
          and exists (select 1 from public.staff_roles r where r.staff_id = st.id and r.local_id = st.local_id and r.role = 'encargado')
      loop
        perform private.notify(v_item.local_id, v_staff, 'retiro_vencido', v_title, v_body, '/mesero?sesion=' || v_item.session_id);
      end loop;
    end if;
  end loop;
end;
$$;

