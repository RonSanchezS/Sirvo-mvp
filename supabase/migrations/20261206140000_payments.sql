-- SCRUM-35/F5.5: registrar pagos y devoluciones. Sin tarjeta ni propina: el método es efectivo o qr (check de payments).
-- RN-01 register_payment: dueño, encargado, cajero y mesero; cocina no.
-- RN-02 monto <= saldo (amount_exceeds_balance) y referencia única por local (duplicate_reference, índice payments_local_reference_idx).
-- RN-03 (D19) la misma clave devuelve la fila ya guardada, sin error; una clave de otra sesión o de otro tipo -> invalid_state.
-- RN-05 (D14) register_refund: encargado o dueño; saldo < 0, monto <= -saldo, ítem anulado de la sesión y motivo; si no, refund_not_allowed.
-- Ambas bloquean la sesión, auditan y llaman a try_close_session (D13). Los avisos los emite el trigger notify_payments.
-- Sin require_writable: cobrar cierra servicio ya consumido, como en F5.4.

create function public.register_payment(
  p_session uuid, p_method text, p_amount_cents bigint, p_reference text, p_idempotency_key uuid
) returns public.payments
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_payment public.payments;
  v_reference text := nullif(btrim(p_reference), '');
  v_constraint text;
begin
  -- 1. Idempotencia (D19): la clave repetida devuelve el pago guardado, a quien tenga el rol en ese local.
  select * into v_payment from public.payments where idempotency_key = p_idempotency_key;
  if found then
    perform private.require_role(v_payment.local_id, array['dueno', 'encargado', 'cajero', 'mesero']);
    if v_payment.session_id <> p_session or v_payment.kind <> 'payment' then perform private.fail('invalid_state'); end if;
    return v_payment;
  end if;

  -- 2 y 3. Bloquear la sesión y validar el rol.
  select * into v_session from public.table_sessions where id = p_session for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_session.local_id, array['dueno', 'encargado', 'cajero', 'mesero']);

  -- Un reintento concurrente con la misma clave esperó el bloqueo: ahora ve el pago del primero.
  select * into v_payment from public.payments where idempotency_key = p_idempotency_key;
  if found then
    if v_payment.session_id <> p_session or v_payment.kind <> 'payment' then perform private.fail('invalid_state'); end if;
    return v_payment;
  end if;

  if p_idempotency_key is null or p_method is null or p_method not in ('efectivo', 'qr')
    or p_amount_cents is null or p_amount_cents <= 0 then
    perform private.fail('invalid_state');
  end if;
  if v_session.status <> 'open' then perform private.fail('invalid_state'); end if;

  -- 4. Monto y referencia.
  if p_amount_cents > private.session_balance(p_session) then perform private.fail('amount_exceeds_balance'); end if;
  begin
    insert into public.payments (local_id, session_id, kind, method, amount_cents, reference, staff_id, idempotency_key)
    values (v_session.local_id, p_session, 'payment', p_method, p_amount_cents, v_reference,
      private.current_staff_id(v_session.local_id), p_idempotency_key)
    returning * into v_payment;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    -- Solo la referencia repetida es error de negocio; otra violación (clave usada por otra sesión en paralelo) se propaga.
    if v_constraint = 'payments_local_reference_idx' then perform private.fail('duplicate_reference'); end if;
    raise;
  end;

  -- 5. Auditoría y cierre.
  perform private.audit(v_session.local_id, 'register_payment', 'payment', v_payment.id, null, to_jsonb(v_payment), null);
  perform private.try_close_session(p_session);
  return v_payment;
end;
$$;

create function public.register_refund(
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
      where i.id = p_item_id and i.local_id = v_session.local_id and i.session_id = p_session and i.state = 'anulado'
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

revoke all on function public.register_payment(uuid, text, bigint, text, uuid),
  public.register_refund(uuid, uuid, text, bigint, text, uuid) from public, anon;
grant execute on function public.register_payment(uuid, text, bigint, text, uuid),
  public.register_refund(uuid, uuid, text, bigint, text, uuid) to authenticated;
