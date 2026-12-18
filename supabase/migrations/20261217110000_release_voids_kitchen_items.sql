-- Liberar una mesa anula lo que sigue en cocina (nuevo, preparando, listo).
-- Antes la sesión se cerraba con esos ítems vivos: el KDS los seguía mostrando, cocina podía marcarlos listos
-- (y el mesero recibía el aviso), pero la app del mesero ya no los veía porque la sesión estaba cerrada,
-- así que nadie podía entregarlos y "Esperando retiro" quedaba para siempre.
-- El saldo pendiente que se audita se calcula antes de anular, como hasta ahora (D24).

create or replace function public.release_table(p_session uuid, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_after public.table_sessions;
  v_balance bigint;
  v_staff uuid;
  v_item public.order_items;
  v_voided public.order_items;
  v_reason text := 'Mesa liberada: ' || trim(coalesce(p_reason, ''));
begin
  select * into v_session from public.table_sessions where id = p_session for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_session.local_id, array['dueno', 'encargado', 'mesero']);
  if coalesce(trim(p_reason), '') = '' then perform private.fail('reason_required'); end if;
  if v_session.status = 'closed' then
    return jsonb_build_object('session_id', v_session.id, 'changed', false);
  end if;

  v_balance := private.session_balance(p_session);
  v_staff := private.current_staff_id(v_session.local_id);

  for v_item in
    select * from public.order_items
     where session_id = p_session and state in ('nuevo', 'preparando', 'listo')
     order by created_at, id
       for update
  loop
    update public.order_items
       set state = 'anulado', previous_state = v_item.state, voided_at = now(), void_reason = v_reason,
           voided_by = v_staff, ready_overdue = false
     where id = v_item.id
    returning * into v_voided;
    perform private.audit(v_session.local_id, 'void_item', 'order_item', v_item.id, to_jsonb(v_item), to_jsonb(v_voided), v_reason);
  end loop;

  update public.table_sessions set status = 'closed', closed_at = now() where id = p_session
  returning * into v_after;

  perform private.audit(v_session.local_id, 'release_table', 'table_session', p_session,
    to_jsonb(v_session), to_jsonb(v_after) || jsonb_build_object('pending_balance_cents', v_balance), trim(p_reason));
  return jsonb_build_object('session_id', v_session.id, 'balance_cents', v_balance, 'changed', true);
end;
$$;

revoke all on function public.release_table(uuid, text) from public, anon;
grant execute on function public.release_table(uuid, text) to authenticated;

-- Datos que ya quedaron atascados: ítems activos de sesiones cerradas. Se anulan y se auditan igual.
do $$
declare
  v_item public.order_items;
  v_voided public.order_items;
begin
  for v_item in
    select oi.* from public.order_items oi
      join public.table_sessions s on s.id = oi.session_id
     where s.status = 'closed' and oi.state in ('nuevo', 'preparando', 'listo')
       for update of oi
  loop
    update public.order_items
       set state = 'anulado', previous_state = v_item.state, voided_at = now(),
           void_reason = 'Mesa liberada con el plato en cocina', ready_overdue = false
     where id = v_item.id
    returning * into v_voided;
    perform private.audit(v_item.local_id, 'void_item', 'order_item', v_item.id, to_jsonb(v_item), to_jsonb(v_voided),
      'Mesa liberada con el plato en cocina');
  end loop;
end;
$$;
