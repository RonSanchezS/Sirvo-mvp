-- Comensal: el carrito guarda su propia copia, solo se envía lo que se ve y seguir pidiendo respeta el traslado.

-- Copia de nombres y precios al reservar: editar el catálogo no borra las instrucciones de un carrito.
alter table public.cart_items
  add column removed_ingredients text[] not null default '{}',
  add column extras jsonb not null default '[]' check (jsonb_typeof(extras) = 'array');
update public.cart_items ci set
  removed_ingredients = array(select i.name from public.dish_ingredients i where i.id = any (ci.removed_ingredient_ids) order by i.name),
  extras = coalesce((select jsonb_agg(jsonb_build_object('name', e.name, 'price_cents', e.price_cents) order by e.name)
    from public.dish_extras e where e.id = any (ci.extra_ids)), '[]'::jsonb);

create or replace function public.add_to_cart(
  p_session uuid, p_dish uuid, p_portion uuid, p_removed uuid[], p_extras uuid[], p_qty integer,
  p_notes text, p_allergens text[], p_allergy_note text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_local uuid := private.cart_local(p_session);
  v_removed uuid[] := array(select distinct unnest(coalesce(p_removed, '{}')));
  v_extras uuid[] := array(select distinct unnest(coalesce(p_extras, '{}')));
  v_allergens text[] := array(select distinct unnest(coalesce(p_allergens, '{}')));
  v_removed_names text[];
  v_extras_copy jsonb;
  v_price bigint;
  v_id uuid;
  v_until timestamptz := now() + interval '10 minutes';
begin
  if p_qty is null or p_qty not between 1 and 20
     or char_length(coalesce(p_notes, '')) > 120 or char_length(coalesce(p_allergy_note, '')) > 120 then
    perform private.fail('invalid_state');
  end if;
  -- Mismo bloqueo que submit_order: un plato nuevo no se cuela en un pedido que ya se comparó con la pantalla.
  perform 1 from public.session_devices where session_id = p_session and device_uid = auth.uid() for no key update;
  -- Serializa las reservas del mismo plato.
  perform 1 from public.dishes where id = p_dish and local_id = v_local for update;
  if not found then perform private.fail('not_found'); end if;
  v_removed_names := array(select i.name from public.dish_ingredients i where i.id = any (v_removed) and i.dish_id = p_dish order by i.name);
  v_extras_copy := coalesce((select jsonb_agg(jsonb_build_object('name', e.name, 'price_cents', e.price_cents) order by e.name)
    from public.dish_extras e where e.id = any (v_extras) and e.dish_id = p_dish), '[]'::jsonb);
  select price_cents into v_price from public.dish_portions where id = p_portion and dish_id = p_dish and local_id = v_local;
  if not found
     or cardinality(v_removed_names) <> cardinality(v_removed)
     or jsonb_array_length(v_extras_copy) <> cardinality(v_extras)
     or (select count(*) from public.allergens where code = any (v_allergens)) <> cardinality(v_allergens) then
    perform private.fail('invalid_state');
  end if;
  if not private.cart_fits(p_dish, p_qty, null) then perform private.fail('insufficient_availability'); end if;

  v_price := v_price + coalesce((select sum((e ->> 'price_cents')::bigint) from jsonb_array_elements(v_extras_copy) e), 0);
  perform private.cart_extend(p_session);
  insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids,
    removed_ingredients, extras, qty, unit_price_cents, notes, allergens, allergy_note, reserved_until)
  values (v_local, p_session, auth.uid(), p_dish, p_portion, v_removed, v_extras, v_removed_names, v_extras_copy, p_qty, v_price,
    nullif(p_notes, ''), v_allergens, nullif(p_allergy_note, ''), v_until)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'reserved_until', v_until);
end;
$$;

drop function public.submit_order(uuid, uuid);
create function public.submit_order(p_session uuid, p_idempotency_key uuid, p_expected jsonb default null) returns jsonb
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

  -- for share: un cobro o una liberación (for update) espera a que el pedido entre, y no cierra la mesa con platos en camino.
  select * into v_session from public.table_sessions where id = p_session and status = 'open' for share;
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;
  v_local := v_session.local_id;
  if (private.local_subscription(v_local)).status = 'paused' then perform private.fail('subscription_paused'); end if;
  perform private.require_writable(v_local);

  perform 1 from public.session_devices where session_id = p_session and device_uid = auth.uid() for no key update;
  perform 1 from public.cart_items where session_id = p_session and device_uid = auth.uid() for update;
  -- p_expected es lo que se ve en pantalla: otra pestaña pudo cambiar el carrito. Una entrada mal formada tampoco coincide.
  if p_expected is not null and (
    select jsonb_agg(x order by x)
    from jsonb_array_elements(case jsonb_typeof(p_expected) when 'array' then p_expected else '[]'::jsonb end) x
  ) is distinct from (
    select jsonb_agg(c.line order by c.line)
    from (select jsonb_build_object('id', ci.id, 'qty', ci.qty, 'unit_price_cents', ci.unit_price_cents) as line
      from public.cart_items ci where ci.session_id = p_session and ci.device_uid = auth.uid()) c
  ) then
    perform private.fail('cart_changed');
  end if;
  if not exists (select 1 from public.cart_items where session_id = p_session and device_uid = auth.uid()) then
    perform private.fail('invalid_state');
  end if;

  -- Un plato agotado, oculto o de una categoría oculta no llega a cocina aunque su reserva siga vigente.
  if exists (select 1 from public.cart_items ci where ci.session_id = p_session and ci.device_uid = auth.uid()
             and not private.dish_orderable(ci.dish_id)) then
    perform private.fail('cart_expired');
  end if;

  -- Revalida los vencidos por plato (en orden, sin bloqueos cruzados). Las reservas vigentes ya cuentan como propias.
  for v_dish, v_qty in
    select ci.dish_id, sum(ci.qty)::integer from public.cart_items ci
    where ci.session_id = p_session and ci.device_uid = auth.uid() and ci.reserved_until <= now()
    group by ci.dish_id order by ci.dish_id
  loop
    perform 1 from public.dishes where id = v_dish for update;
    if not private.cart_fits(v_dish, v_qty, null) then perform private.fail('cart_expired'); end if;
  end loop;

  -- Con ubicación configurada, la confianza es por celular: quien tiene una foto del QR no pide directo desde lejos.
  select case
    when l.order_mode = 'aprobacion' then 'pending_confirmation'
    when l.latitude is not null and v_session.opened_via <> 'nfc' then
      case when private.device_trusted(p_session) then 'sent' else 'pending_confirmation' end
    when v_session.opened_via = 'qr' and not v_session.first_order_confirmed then 'pending_confirmation'
    else 'sent' end
  into v_status from public.locals l where l.id = v_local;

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
    ci.removed_ingredients, ci.extras, ci.unit_price_cents, ci.notes, ci.allergens, ci.allergy_note, 'nuevo'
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
revoke all on function public.submit_order(uuid, uuid, jsonb) from public, anon;
grant execute on function public.submit_order(uuid, uuid, jsonb) to authenticated;

drop function public.join_table(text);
create function public.join_table(p_token text, p_continue uuid default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_table public.tables;
  v_local public.locals;
  v_via text;
  v_session public.table_sessions;
  v_staff uuid;
  v_last_table uuid;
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

  -- Sigue pidiendo tras cerrarse la cuenta: parte de la última mesa de esa sesión, no de la del QR que escaneó al llegar.
  select t.id into v_last_table from public.table_sessions s
  join public.session_devices sd on sd.session_id = s.id and sd.device_uid = auth.uid()
  join public.tables t on t.id = s.table_id and t.active
  where s.id = p_continue and s.local_id = v_local.id and s.status = 'closed' and s.closed_at > now() - interval '12 hours';
  if found then
    select * into v_table from public.tables where id = v_last_table;
  end if;

  -- El mesero trasladó la mesa de este dispositivo: al recargar con el QR viejo sigue en su sesión, no abre otra
  -- ni entra a la del grupo que se sentó después en la mesa vieja.
  select s.* into v_session from public.session_devices sd
  join public.table_sessions s on s.id = sd.session_id and s.status = 'open'
  where sd.device_uid = auth.uid() and sd.local_id = v_local.id
    and exists (select 1 from public.audit_log a where a.action = 'transfer_session' and a.entity_id = s.id
                and a.before ->> 'table_id' = v_table.id::text)
  order by s.opened_at desc limit 1;
  if found then
    select * into v_table from public.tables where id = v_session.table_id;
  else
    select * into v_session from public.table_sessions where table_id = v_table.id and status = 'open';
  end if;
  if v_session.id is null then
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
    'table_id', v_table.id,
    'table_number', v_table.number,
    'opened_via', v_session.opened_via,
    'can_order', private.can_take_orders(v_local.id),
    'needs_first_confirmation', not v_session.first_order_confirmed,
    -- El menú ofrece compartir la ubicación solo si así el pedido entra directo.
    'location_check', v_local.latitude is not null and v_local.order_mode <> 'aprobacion'
      and v_session.opened_via <> 'nfc' and not private.device_trusted(v_session.id));
end;
$$;
revoke all on function public.join_table(text, uuid) from public, anon;
grant execute on function public.join_table(text, uuid) to authenticated;
