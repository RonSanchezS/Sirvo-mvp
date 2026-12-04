-- SCRUM-22/F3.4: enviar el carrito del dispositivo como pedido idempotente.
-- RN-01 la misma clave devuelve el mismo pedido. RN-02 carrito vacío → invalid_state; vencido sin disponibilidad → cart_expired.
-- RN-03 estado inicial: pending_confirmation (modo aprobación, o QR con la primera confirmación pendiente) o sent.
-- RN-04 una fila de order_items por unidad (qty 1) con nombres, precio y alérgenos congelados.
-- Suscripción pausada → subscription_paused; cualquier otro local sin permiso para tomar pedidos → read_only.

create function public.submit_order(p_session uuid, p_idempotency_key uuid) returns jsonb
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
      'Un comensal envió un pedido que espera tu confirmación.', '/mesero');
  end if;
  return jsonb_build_object('order_id', v_order.id, 'status', v_order.status);
end;
$$;

revoke all on function public.submit_order(uuid, uuid) from public, anon;
grant execute on function public.submit_order(uuid, uuid) to authenticated;
