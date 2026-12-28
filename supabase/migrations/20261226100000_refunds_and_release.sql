-- Devoluciones y liberación de mesa (docs/plan-correcciones.md, C1).

-- Caso 04: un plato pagado que cocina rechaza por alérgeno también se devuelve (amplía D14). El tope sigue siendo el saldo a favor.
create or replace function public.register_refund(
  p_session uuid, p_item_id uuid, p_method text, p_amount bigint, p_reason text, p_key uuid
) returns public.payments
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_payment public.payments;
  v_reason text := nullif(btrim(p_reason), '');
begin
  select * into v_payment from public.payments where idempotency_key = p_key;
  if found then
    perform private.require_role(v_payment.local_id, array['dueno', 'encargado']);
    if v_payment.session_id <> p_session or v_payment.kind <> 'refund' then perform private.fail('invalid_state'); end if;
    return v_payment;
  end if;

  select * into v_session from public.table_sessions where id = p_session for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_session.local_id, array['dueno', 'encargado']);

  select * into v_payment from public.payments where idempotency_key = p_key;
  if found then
    if v_payment.session_id <> p_session or v_payment.kind <> 'refund' then perform private.fail('invalid_state'); end if;
    return v_payment;
  end if;

  if p_key is null or p_method is null or p_method not in ('efectivo', 'qr') then perform private.fail('invalid_state'); end if;
  if v_session.status <> 'open' then perform private.fail('invalid_state'); end if;

  -- D14: todas las condiciones de negocio fallan con el mismo código.
  if v_reason is null or p_amount is null or p_amount <= 0
    or p_amount > -private.session_balance(p_session)
    or not exists (
      select 1 from public.order_items i
      where i.id = p_item_id and i.local_id = v_session.local_id and i.session_id = p_session and i.state in ('anulado', 'rechazado')
    )
  then
    perform private.fail('refund_not_allowed');
  end if;

  insert into public.payments (local_id, session_id, kind, method, amount_cents, order_item_id, reason, staff_id, idempotency_key)
  values (v_session.local_id, p_session, 'refund', p_method, p_amount, p_item_id, v_reason,
    private.current_staff_id(v_session.local_id), p_key)
  returning * into v_payment;

  perform private.audit(v_session.local_id, 'register_refund', 'payment', v_payment.id, null, to_jsonb(v_payment), v_reason);
  perform private.try_close_session(p_session);
  return v_payment;
end;
$$;

revoke all on function public.register_refund(uuid, uuid, text, bigint, text, uuid) from public, anon;
grant execute on function public.register_refund(uuid, uuid, text, bigint, text, uuid) to authenticated;

-- Caso 05: si al anular lo que sigue en cocina queda dinero a favor del comensal, falla con refund_pending y se revierte todo.
-- El saldo devuelto y auditado sigue siendo el previo a anular (D24).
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

  if private.session_balance(p_session) < 0 then perform private.fail('refund_pending'); end if;

  update public.table_sessions set status = 'closed', closed_at = now() where id = p_session
  returning * into v_after;

  perform private.audit(v_session.local_id, 'release_table', 'table_session', p_session,
    to_jsonb(v_session), to_jsonb(v_after) || jsonb_build_object('pending_balance_cents', v_balance), trim(p_reason));
  return jsonb_build_object('session_id', v_session.id, 'balance_cents', v_balance, 'changed', true);
end;
$$;

revoke all on function public.release_table(uuid, text) from public, anon;
grant execute on function public.release_table(uuid, text) to authenticated;
