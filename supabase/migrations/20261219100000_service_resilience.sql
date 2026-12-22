-- Revisión de uso real (diciembre 2026): carreras y estados que el flujo feliz no cubre.

-- ¿Se puede pedir el plato ahora? (activo, disponible y con su categoría visible.)
create function private.dish_orderable(p_dish uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.dishes d join public.categories c on c.id = d.category_id and c.local_id = d.local_id
    where d.id = p_dish and d.active and d.available and c.active);
$$;
revoke all on function private.dish_orderable(uuid) from public, anon, authenticated;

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

  -- for share: un cobro o una liberación (for update) espera a que el pedido entre, y no cierra la mesa con platos en camino.
  select * into v_session from public.table_sessions where id = p_session and status = 'open' for share;
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;
  v_local := v_session.local_id;
  if (private.local_subscription(v_local)).status = 'paused' then perform private.fail('subscription_paused'); end if;
  perform private.require_writable(v_local);

  perform 1 from public.cart_items where session_id = p_session and device_uid = auth.uid() for update;
  if not found then perform private.fail('invalid_state'); end if;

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

create or replace function public.refresh_cart(p_session uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  r public.cart_items;
  v_sold_out uuid[] := '{}';
  v_until timestamptz := now() + interval '10 minutes';
begin
  perform private.cart_local(p_session);
  -- Orden por plato: evita bloqueos cruzados entre dos dispositivos que refrescan a la vez.
  for r in select * from public.cart_items where session_id = p_session and device_uid = auth.uid()
    and reserved_until <= now() order by dish_id, created_at
  loop
    perform 1 from public.dishes where id = r.dish_id for update;
    if private.cart_fits(r.dish_id, r.qty, r.id) then
      update public.cart_items set reserved_until = v_until where id = r.id;
    else
      v_sold_out := v_sold_out || r.id;
    end if;
  end loop;
  v_sold_out := v_sold_out || array(select ci.id from public.cart_items ci
    where ci.session_id = p_session and ci.device_uid = auth.uid() and ci.reserved_until > now()
      and not private.dish_orderable(ci.dish_id) order by ci.created_at);
  return jsonb_build_object('reserved_until', private.cart_extend(p_session), 'sold_out', to_jsonb(v_sold_out));
end;
$$;

create or replace function public.staff_submit_order(p_session uuid, p_items jsonb, p_idempotency_key uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_session public.table_sessions;
  r record;
  v_dish uuid;
  v_qty integer;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  if p_idempotency_key is null then perform private.fail('invalid_state'); end if;

  -- Serializa los reintentos de la misma clave: el segundo devuelve el pedido del primero (D19).
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key::text, 0));
  select * into v_order from public.orders where idempotency_key = p_idempotency_key;
  if found then
    perform private.require_role(v_order.local_id, array['dueno', 'encargado', 'mesero']);
    if v_order.session_id <> p_session or v_order.source <> 'mesero' then perform private.fail('forbidden'); end if;
    return jsonb_build_object('order_id', v_order.id, 'status', v_order.status);
  end if;

  select * into v_session from public.table_sessions where id = p_session for share;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_session.local_id, array['dueno', 'encargado', 'mesero']);
  if v_session.status <> 'open' then perform private.fail('invalid_state'); end if;
  if (private.local_subscription(v_session.local_id)).status = 'paused' then perform private.fail('subscription_paused'); end if;
  perform private.require_writable(v_session.local_id);

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    perform private.fail('invalid_state');
  end if;
  for r in select * from jsonb_to_recordset(p_items) as x(dish_id uuid, portion_id uuid, removed uuid[], extras uuid[],
    qty integer, notes text, allergens text[], allergy_note text)
  loop
    if r.qty is null or r.qty not between 1 and 20
       or char_length(coalesce(r.notes, '')) > 120 or char_length(coalesce(r.allergy_note, '')) > 120
       or not exists (select 1 from public.dish_portions p
         where p.id = r.portion_id and p.dish_id = r.dish_id and p.local_id = v_session.local_id)
       or (select count(*) from public.dish_ingredients i where i.dish_id = r.dish_id and i.id = any (r.removed))
          <> cardinality(array(select distinct unnest(coalesce(r.removed, '{}'))))
       or (select count(*) from public.dish_extras e where e.dish_id = r.dish_id and e.id = any (r.extras))
          <> cardinality(array(select distinct unnest(coalesce(r.extras, '{}'))))
       or (select count(*) from public.allergens a where a.code = any (r.allergens))
          <> cardinality(array(select distinct unnest(coalesce(r.allergens, '{}')))) then
      perform private.fail('invalid_state');
    end if;
  end loop;

  -- Disponibilidad por plato, en orden (sin bloqueos cruzados), con la misma cuenta que el carrito.
  for v_dish, v_qty in
    select x.dish_id, sum(x.qty)::integer from jsonb_to_recordset(p_items) as x(dish_id uuid, qty integer)
    group by x.dish_id order by x.dish_id
  loop
    perform 1 from public.dishes where id = v_dish for update;
    if not private.cart_fits(v_dish, v_qty, null) then perform private.fail('insufficient_availability'); end if;
  end loop;

  insert into public.orders (local_id, session_id, device_uid, staff_id, source, status, idempotency_key, sent_at)
  values (v_session.local_id, p_session, null, private.current_staff_id(v_session.local_id), 'mesero', 'sent',
    p_idempotency_key, now())
  returning * into v_order;

  -- D7: una fila por unidad, con nombres y precio congelados.
  insert into public.order_items (local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients,
    extras, unit_price_cents, notes, allergens, allergy_note, state)
  select v_session.local_id, p_session, v_order.id, x.dish_id, d.name, p.name,
    array(select i.name from public.dish_ingredients i where i.dish_id = x.dish_id and i.id = any (x.removed) order by i.name),
    coalesce((select jsonb_agg(jsonb_build_object('name', e.name, 'price_cents', e.price_cents) order by e.name)
      from public.dish_extras e where e.dish_id = x.dish_id and e.id = any (x.extras)), '[]'::jsonb),
    p.price_cents + coalesce((select sum(e.price_cents) from public.dish_extras e
      where e.dish_id = x.dish_id and e.id = any (x.extras)), 0),
    nullif(x.notes, ''), array(select distinct unnest(coalesce(x.allergens, '{}'))), nullif(x.allergy_note, ''), 'nuevo'
  from jsonb_to_recordset(p_items) as x(dish_id uuid, portion_id uuid, removed uuid[], extras uuid[],
    qty integer, notes text, allergens text[], allergy_note text)
  join public.dishes d on d.id = x.dish_id
  join public.dish_portions p on p.id = x.portion_id
  cross join generate_series(1, x.qty);

  -- El mesero está en la mesa: los pedidos QR siguientes ya no esperan la primera confirmación.
  update public.table_sessions set first_order_confirmed = true where id = p_session and not first_order_confirmed;
  return jsonb_build_object('order_id', v_order.id, 'status', v_order.status);
end;
$$;

create or replace function public.transfer_session(p_session uuid, p_dest_table uuid) returns jsonb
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

  -- El KDS muestra el número de mesa: sin este aviso seguiría con el viejo.
  perform realtime.send(jsonb_build_object('type', 'table_sessions', 'id', p_session), 'change',
    'local:' || v_session.local_id || ':kds', true);
  perform private.audit(v_session.local_id, 'transfer_session', 'table_session', p_session,
    jsonb_build_object('table_id', v_session.table_id), jsonb_build_object('table_id', v_dest.id), null);
  return jsonb_build_object('session_id', v_session.id, 'table_id', v_dest.id, 'changed', true);
end;
$$;

create or replace function public.kds_items(p_local uuid)
returns table (
  id uuid, order_id uuid, table_number integer, order_at timestamptz,
  dish_name text, portion_name text, removed_ingredients text[], extras jsonb, notes text,
  allergens text[], allergy_note text, state text, ready_at timestamptz, ready_overdue boolean
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_role(p_local, array['cocina', 'encargado', 'dueno']);

  return query
  select oi.id, oi.order_id, t.number, coalesce(o.sent_at, o.created_at),
    oi.dish_name, oi.portion_name, oi.removed_ingredients, oi.extras, oi.notes,
    array(select a.name from public.allergens a where a.code = any (oi.allergens) order by a.name),
    oi.allergy_note, oi.state, oi.ready_at, oi.ready_overdue
  from public.order_items oi
  join public.orders o on o.id = oi.order_id and o.status = 'sent'
  join public.table_sessions s on s.id = oi.session_id
  join public.tables t on t.id = s.table_id
  where oi.local_id = p_local
    and oi.state in ('nuevo', 'preparando', 'listo')
    and (s.status = 'open' or oi.created_at >= private.business_day_start(p_local))
  order by coalesce(o.sent_at, o.created_at), o.id, oi.created_at, oi.id;
end;
$$;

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
    -- El mesero trasladó la mesa de este dispositivo: al recargar con el QR viejo sigue en su sesión, no abre otra.
    select s.* into v_session from public.session_devices sd
    join public.table_sessions s on s.id = sd.session_id and s.status = 'open'
    where sd.device_uid = auth.uid() and sd.local_id = v_local.id
      and exists (select 1 from public.audit_log a where a.action = 'transfer_session' and a.entity_id = s.id
                  and a.before ->> 'table_id' = v_table.id::text)
    order by s.opened_at desc limit 1;
    if found then
      select * into v_table from public.tables where id = v_session.table_id;
    end if;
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
    'table_number', v_table.number,
    'opened_via', v_session.opened_via,
    'can_order', private.can_take_orders(v_local.id),
    'needs_first_confirmation', not v_session.first_order_confirmed);
end;
$$;

create or replace function public.staff_deactivate(p_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff := private.manageable_staff(p_id);
begin
  if not v_staff.active then perform private.fail('invalid_state'); end if;
  update public.staff set active = false where id = p_id;
  -- Sin esto sus mesas abiertas quedan sin nadie que reciba llamados, pedidos ni platos listos.
  update public.table_sessions s set assigned_staff_id = private.pick_session_staff(s.local_id,
      (select t.zone_id from public.tables t where t.id = s.table_id))
  where s.assigned_staff_id = p_id and s.status = 'open';
  update public.shifts set ended_at = now() where staff_id = p_id and ended_at is null;
  delete from public.push_subscriptions where staff_id = p_id;
  perform private.audit(v_staff.local_id, 'deactivate_staff', 'staff', p_id,
    jsonb_build_object('active', true), jsonb_build_object('active', false), null);
  return v_staff.auth_user_id;
end;
$$;
