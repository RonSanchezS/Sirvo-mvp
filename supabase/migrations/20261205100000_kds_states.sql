-- SCRUM-27/F4.1: estados del KDS y rechazo por alérgeno.
-- RN-01 avanza nuevo→preparando→listo; deshacer (preparando→nuevo, listo→preparando) solo hacia previous_state.
-- RN-02 cocina/encargado/dueno operan; mesero solo pasa a listo. RN-03 mismo estado = no-op.
-- RN-04 el rechazo solo desde nuevo/preparando, sale del total (session_balance excluye 'rechazado') y llama al cierre.
-- Una suscripción pausada bloquea la cocina (subscription_paused).
-- Solo ítems de pedidos 'sent' (lo que ve el KDS). El aviso al KDS lo da el trigger notify_order_items (F1.7).

create function public.set_item_state(p_item uuid, p_to text) returns jsonb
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
        'Mesa ' || v_number || ': ' || v_item.dish_name || ' listo', 'Retíralo en cocina.', '/mesero');
    end if;
  end if;
  return jsonb_build_object('item_id', v_item.id, 'state', p_to, 'changed', true);
end;
$$;

create function public.reject_item_allergen(p_item uuid) returns jsonb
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
      'Mesa ' || v_number || ': ' || v_item.dish_name || ' rechazado', 'No se puede sin alérgeno.', '/mesero');
  end if;
  perform private.try_close_session(v_item.session_id);
  return jsonb_build_object('item_id', v_item.id, 'state', 'rechazado', 'changed', true);
end;
$$;

revoke all on function public.set_item_state(uuid, text), public.reject_item_allergen(uuid) from public, anon;
grant execute on function public.set_item_state(uuid, text), public.reject_item_allergen(uuid) to authenticated;
