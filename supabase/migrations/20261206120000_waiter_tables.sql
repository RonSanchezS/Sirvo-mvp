-- SCRUM-31/F5.3: mesas, llamados y pedidos desde la app del mesero.
-- RN-02 confirm_order: mesero/encargado/dueño; pasa a sent, marca first_order_confirmed y audita.
-- RN-03 void_item: plantilla 4.2 (nuevo: mesero/encargado/dueño; después: encargado/dueño) y motivo siempre obligatorio.
-- RN-04 staff_submit_order va directo a sent con source mesero, sin dispositivo e idempotente (D19);
-- staff_open_table abre con opened_via mesero, así los pedidos QR posteriores no esperan confirmación.
-- Tiempo real (D17): aviso mínimo {type, id} en local:<id>:floor para que la grilla del mesero vuelva a leer.

create function private.notify_floor() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('type', tg_table_name, 'id', new.id), 'change', 'local:' || new.local_id || ':floor', true);
  return null;
end;
$$;
revoke all on function private.notify_floor() from public, anon, authenticated;

create trigger notify_floor_table_sessions after insert or update on public.table_sessions
  for each row execute function private.notify_floor();
create trigger notify_floor_waiter_calls after insert or update on public.waiter_calls
  for each row execute function private.notify_floor();
create trigger notify_floor_orders after insert or update on public.orders
  for each row execute function private.notify_floor();
create trigger notify_floor_order_items after insert or update on public.order_items
  for each row execute function private.notify_floor();
create trigger notify_floor_payments after insert or update on public.payments
  for each row execute function private.notify_floor();

-- Igual que 20261202234000, más el tópico del salón (quienes ven la grilla: dueño, encargado, cajero y mesero).
create or replace function private.can_listen(p_topic text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_local_id uuid;
begin
  if auth.uid() is null or p_topic is null or length(p_topic) > 50 then
    return false;
  end if;

  if p_topic ~ '^local:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:kds$' then
    v_id := substring(p_topic from 7 for 36)::uuid;
    return private.has_role(v_id, array['dueno', 'encargado', 'mesero', 'cocina']);
  end if;

  if p_topic ~ '^local:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:floor$' then
    v_id := substring(p_topic from 7 for 36)::uuid;
    return private.has_role(v_id, array['dueno', 'encargado', 'cajero', 'mesero']);
  end if;

  if p_topic ~ '^staff:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    v_id := substring(p_topic from 7)::uuid;
    return exists (
      select 1
      from public.staff s
      where s.id = v_id
        and s.auth_user_id = (select auth.uid())
        and s.active
    );
  end if;

  if p_topic ~ '^session:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    v_id := substring(p_topic from 9)::uuid;

    select s.local_id
      into v_local_id
      from public.table_sessions s
      where s.id = v_id;

    return v_local_id is not null
      and (
        private.is_session_device(v_id)
        or private.is_local_staff(v_local_id)
      );
  end if;

  return false;
end;
$$;

-- "Atendido": idempotente; un llamado ya resuelto no cambia.
create function public.resolve_call(p_call uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_call public.waiter_calls;
begin
  select * into v_call from public.waiter_calls where id = p_call for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_call.local_id, array['dueno', 'encargado', 'mesero']);
  if v_call.resolved_at is not null then return; end if;

  update public.waiter_calls set resolved_at = now(), resolved_by = private.current_staff_id(v_call.local_id)
  where id = p_call;
end;
$$;

create function public.confirm_order(p_order uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_after public.orders;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_order.local_id, array['dueno', 'encargado', 'mesero']);
  if v_order.status = 'sent' then
    return jsonb_build_object('order_id', v_order.id, 'status', v_order.status, 'changed', false);
  end if;
  if (private.local_subscription(v_order.local_id)).status = 'paused' then perform private.fail('subscription_paused'); end if;
  perform private.require_writable(v_order.local_id);
  if not exists (select 1 from public.table_sessions s where s.id = v_order.session_id and s.status = 'open') then
    perform private.fail('invalid_state');
  end if;

  -- El trigger notify_orders avisa al KDS al pasar a sent.
  update public.orders set status = 'sent', sent_at = now(), confirmed_by = private.current_staff_id(v_order.local_id)
  where id = p_order
  returning * into v_after;
  update public.table_sessions set first_order_confirmed = true
  where id = v_order.session_id and not first_order_confirmed;

  perform private.audit(v_order.local_id, 'confirm_order', 'order', p_order, to_jsonb(v_order), to_jsonb(v_after), null);
  return jsonb_build_object('order_id', v_after.id, 'status', v_after.status, 'changed', true);
end;
$$;

-- Plantilla 4.2.
create function public.void_item(p_item_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item  public.order_items;
  v_after public.order_items;
begin
  -- 1. Cargar y bloquear la fila
  select * into v_item from public.order_items where id = p_item_id for update;
  if not found then perform private.fail('not_found'); end if;

  -- 2. Permisos (y motivo obligatorio en todo caso: lo pide el ticket SCRUM-31)
  if v_item.state = 'nuevo' then
    perform private.require_role(v_item.local_id, array['dueno', 'encargado', 'mesero']);
  else
    perform private.require_role(v_item.local_id, array['dueno', 'encargado']);
  end if;
  if coalesce(trim(p_reason), '') = '' then perform private.fail('reason_required'); end if;

  -- 3. Estado e idempotencia
  if v_item.state = 'anulado' then return; end if;
  if v_item.state in ('rechazado') then perform private.fail('invalid_state'); end if;

  -- 4. Escribir
  update public.order_items
     set state = 'anulado', previous_state = v_item.state, voided_at = now(), void_reason = trim(p_reason),
         voided_by = private.current_staff_id(v_item.local_id)
   where id = p_item_id
  returning * into v_after;

  -- 5. Auditoría
  perform private.audit(v_item.local_id, 'void_item', 'order_item', p_item_id,
                        to_jsonb(v_item), to_jsonb(v_after), trim(p_reason));

  -- 6. Efectos derivados
  perform private.try_close_session(v_item.session_id);
end;
$$;

-- p_items: [{dish_id, portion_id, removed?: uuid[], extras?: uuid[], qty, notes?, allergens?: text[], allergy_note?}]
create function public.staff_submit_order(p_session uuid, p_items jsonb, p_idempotency_key uuid) returns jsonb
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

  select * into v_session from public.table_sessions where id = p_session;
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

-- Abrir a mano para clientes sin celular. Si la mesa ya tiene sesión abierta, la devuelve (doble toque).
create function public.staff_open_table(p_table uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_table public.tables;
  v_session public.table_sessions;
begin
  select * into v_table from public.tables where id = p_table and active;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_table.local_id, array['dueno', 'encargado', 'mesero']);
  perform private.require_writable(v_table.local_id);

  insert into public.table_sessions (local_id, table_id, status, opened_via, assigned_staff_id)
  values (v_table.local_id, v_table.id, 'open', 'mesero', private.current_staff_id(v_table.local_id))
  on conflict (table_id) where status = 'open' do nothing
  returning * into v_session;
  if found then
    return jsonb_build_object('session_id', v_session.id, 'created', true);
  end if;
  select * into v_session from public.table_sessions where table_id = v_table.id and status = 'open';
  return jsonb_build_object('session_id', v_session.id, 'created', false);
end;
$$;

revoke all on function public.resolve_call(uuid), public.confirm_order(uuid), public.void_item(uuid, text),
  public.staff_submit_order(uuid, jsonb, uuid), public.staff_open_table(uuid) from public, anon;
grant execute on function public.resolve_call(uuid), public.confirm_order(uuid), public.void_item(uuid, text),
  public.staff_submit_order(uuid, jsonb, uuid), public.staff_open_table(uuid) to authenticated;
