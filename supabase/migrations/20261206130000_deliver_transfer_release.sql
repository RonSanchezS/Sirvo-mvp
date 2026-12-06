-- SCRUM-32/F5.4: entregar ítems, trasladar sesiones y liberar mesas. Roles: mesero, encargado y dueño (D24).
-- RN-01 deliver_item: solo listo -> entregado (repetir es no-op) y luego try_close_session (D13).
-- RN-02 transfer_session: solo cambia table_sessions.table_id (D12); pedidos, saldo y dispositivos siguen a la sesión.
--   Destino con sesión abierta -> table_not_free sin cambios; destino de otro local o inactivo -> not_found.
-- RN-03 release_table: motivo obligatorio; cierra la sesión y audita el saldo pendiente (D24).
-- Sin require_writable: las tres cierran o reordenan servicio ya en curso, no crean consumo nuevo.
-- Los avisos al salón los emite el trigger notify_floor de F5.3.

create function public.deliver_item(p_item uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.order_items;
  v_after public.order_items;
begin
  select * into v_item from public.order_items where id = p_item for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_item.local_id, array['dueno', 'encargado', 'mesero']);
  if v_item.state = 'entregado' then return; end if;
  if v_item.state <> 'listo' then perform private.fail('invalid_state'); end if;

  update public.order_items
     set state = 'entregado', previous_state = v_item.state, delivered_at = now(), ready_overdue = false
   where id = p_item
  returning * into v_after;

  perform private.audit(v_item.local_id, 'deliver_item', 'order_item', p_item,
    jsonb_build_object('state', v_item.state), jsonb_build_object('state', v_after.state), null);
  perform private.try_close_session(v_item.session_id);
end;
$$;

create function public.transfer_session(p_session uuid, p_dest_table uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_dest public.tables;
begin
  select * into v_session from public.table_sessions where id = p_session for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_session.local_id, array['dueno', 'encargado', 'mesero']);
  if v_session.status <> 'open' then perform private.fail('invalid_state'); end if;

  select * into v_dest from public.tables where id = p_dest_table and local_id = v_session.local_id and active;
  if not found then perform private.fail('not_found'); end if;
  -- Reintento de un traslado ya hecho.
  if v_dest.id = v_session.table_id then
    return jsonb_build_object('session_id', v_session.id, 'table_id', v_dest.id, 'changed', false);
  end if;
  if exists (select 1 from public.table_sessions where table_id = v_dest.id and status = 'open') then
    perform private.fail('table_not_free');
  end if;

  begin
    update public.table_sessions set table_id = v_dest.id where id = p_session;
  exception when unique_violation then
    -- Otra sesión ocupó el destino entre la revisión y el cambio (índice table_sessions_open_table_idx).
    perform private.fail('table_not_free');
  end;

  perform private.audit(v_session.local_id, 'transfer_session', 'table_session', p_session,
    jsonb_build_object('table_id', v_session.table_id), jsonb_build_object('table_id', v_dest.id), null);
  return jsonb_build_object('session_id', v_session.id, 'table_id', v_dest.id, 'changed', true);
end;
$$;

create function public.release_table(p_session uuid, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_after public.table_sessions;
  v_balance bigint;
begin
  select * into v_session from public.table_sessions where id = p_session for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_session.local_id, array['dueno', 'encargado', 'mesero']);
  if coalesce(trim(p_reason), '') = '' then perform private.fail('reason_required'); end if;
  if v_session.status = 'closed' then
    return jsonb_build_object('session_id', v_session.id, 'changed', false);
  end if;

  v_balance := private.session_balance(p_session);
  update public.table_sessions set status = 'closed', closed_at = now() where id = p_session
  returning * into v_after;

  perform private.audit(v_session.local_id, 'release_table', 'table_session', p_session,
    to_jsonb(v_session), to_jsonb(v_after) || jsonb_build_object('pending_balance_cents', v_balance), trim(p_reason));
  return jsonb_build_object('session_id', v_session.id, 'balance_cents', v_balance, 'changed', true);
end;
$$;

revoke all on function public.deliver_item(uuid), public.transfer_session(uuid, uuid), public.release_table(uuid, text)
  from public, anon;
grant execute on function public.deliver_item(uuid), public.transfer_session(uuid, uuid), public.release_table(uuid, text)
  to authenticated;
