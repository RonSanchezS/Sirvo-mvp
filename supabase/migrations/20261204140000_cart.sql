-- SCRUM-19/F3.3: carrito con reserva de disponibilidad de 10 minutos.
-- RN-01 solo un dispositivo de la sesión abierta opera su carrito y el local debe tomar pedidos.
-- RN-02 se serializa por plato (for update) y las reservas propias no cuentan contra uno mismo.
-- RN-03 toda modificación extiende los ítems vigentes del dispositivo. RN-04 el precio queda congelado.
-- Un ítem vencido no se extiende solo: se recupera con refresh_cart (sin renovación silenciosa).
-- Entradas inválidas (cantidad, textos, ids ajenos al plato) devuelven invalid_state.

-- Valida identidad, sesión abierta y local con suscripción activa. Devuelve el local.
create function private.cart_local(p_session uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_local uuid;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select s.local_id into v_local from public.table_sessions s where s.id = p_session and s.status = 'open';
  if v_local is null or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;
  perform private.require_writable(v_local);
  return v_local;
end;
$$;

-- ¿Cabe p_qty del plato para el dispositivo actual? Misma cuenta que menu_availability, pero sin sus
-- reservas propias vigentes (salvo las del ítem p_skip, que se reemplaza). Llamar con el plato bloqueado.
create function private.cart_fits(p_dish uuid, p_qty integer, p_skip uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  d public.dishes;
  v_room integer;
begin
  select * into d from public.dishes where id = p_dish and active;
  if not found or not d.available
     or not exists (select 1 from public.categories c where c.id = d.category_id and c.local_id = d.local_id and c.active) then
    return false;
  end if;
  if d.daily_quota is null then return true; end if;
  v_room := d.daily_quota
    - (select count(*) from public.order_items oi
       where oi.local_id = d.local_id and oi.dish_id = d.id and oi.state not in ('anulado', 'rechazado')
         and oi.created_at >= private.business_day_start(d.local_id))::integer
    - (select coalesce(sum(ci.qty), 0) from public.cart_items ci
       where ci.dish_id = d.id and ci.reserved_until > now() and ci.device_uid <> auth.uid())::integer;
  return v_room >= p_qty + (select coalesce(sum(ci.qty), 0) from public.cart_items ci
    where ci.dish_id = d.id and ci.reserved_until > now() and ci.device_uid = auth.uid()
      and ci.id is distinct from p_skip)::integer;
end;
$$;

-- RN-03: extiende todos los ítems vigentes del dispositivo en la sesión; devuelve el nuevo vencimiento.
create function private.cart_extend(p_session uuid) returns timestamptz
language sql security definer set search_path = ''
as $$
  update public.cart_items set reserved_until = now() + interval '10 minutes'
  where session_id = p_session and device_uid = auth.uid() and reserved_until > now()
  returning reserved_until;
$$;

revoke all on function private.cart_local(uuid), private.cart_fits(uuid, integer, uuid), private.cart_extend(uuid)
  from public, anon, authenticated;

create function public.add_to_cart(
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
  v_price bigint;
  v_id uuid;
  v_until timestamptz := now() + interval '10 minutes';
begin
  if p_qty is null or p_qty not between 1 and 20
     or char_length(coalesce(p_notes, '')) > 120 or char_length(coalesce(p_allergy_note, '')) > 120 then
    perform private.fail('invalid_state');
  end if;
  -- Serializa las reservas del mismo plato.
  perform 1 from public.dishes where id = p_dish and local_id = v_local for update;
  if not found then perform private.fail('not_found'); end if;
  select price_cents into v_price from public.dish_portions where id = p_portion and dish_id = p_dish and local_id = v_local;
  if not found
     or (select count(*) from public.dish_ingredients where id = any (v_removed) and dish_id = p_dish) <> cardinality(v_removed)
     or (select count(*) from public.dish_extras where id = any (v_extras) and dish_id = p_dish) <> cardinality(v_extras)
     or (select count(*) from public.allergens where code = any (v_allergens)) <> cardinality(v_allergens) then
    perform private.fail('invalid_state');
  end if;
  if not private.cart_fits(p_dish, p_qty, null) then perform private.fail('insufficient_availability'); end if;

  v_price := v_price + coalesce((select sum(price_cents) from public.dish_extras where id = any (v_extras) and dish_id = p_dish), 0);
  perform private.cart_extend(p_session);
  insert into public.cart_items(local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids, extra_ids,
    qty, unit_price_cents, notes, allergens, allergy_note, reserved_until)
  values (v_local, p_session, auth.uid(), p_dish, p_portion, v_removed, v_extras, p_qty, v_price,
    nullif(p_notes, ''), v_allergens, nullif(p_allergy_note, ''), v_until)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'reserved_until', v_until);
end;
$$;

create function public.update_cart_item(p_item uuid, p_qty integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.cart_items;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select * into v_item from public.cart_items where id = p_item and device_uid = auth.uid();
  if not found then perform private.fail('not_found'); end if;
  perform private.cart_local(v_item.session_id);
  if p_qty is null or p_qty not between 1 and 20 then perform private.fail('invalid_state'); end if;

  perform 1 from public.dishes where id = v_item.dish_id for update;
  -- Se relee con el plato bloqueado: el vencimiento puede haber cambiado.
  select * into v_item from public.cart_items where id = p_item;
  if not found then perform private.fail('not_found'); end if;
  if v_item.reserved_until <= now() then perform private.fail('cart_expired'); end if;
  if p_qty > v_item.qty and not private.cart_fits(v_item.dish_id, p_qty, p_item) then
    perform private.fail('insufficient_availability');
  end if;
  update public.cart_items set qty = p_qty where id = p_item;
  return jsonb_build_object('reserved_until', private.cart_extend(v_item.session_id));
end;
$$;

create function public.remove_cart_item(p_item uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session uuid;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select session_id into v_session from public.cart_items where id = p_item and device_uid = auth.uid();
  if not found then perform private.fail('not_found'); end if;
  perform private.cart_local(v_session);
  delete from public.cart_items where id = p_item;
  return jsonb_build_object('reserved_until', private.cart_extend(v_session));
end;
$$;

-- CA-03: vuelve a reservar los ítems vencidos que sigan disponibles (mismo precio congelado) y extiende los
-- vigentes. Devuelve los ids que ya no están disponibles; siguen en el carrito, vencidos, para quitarlos.
create function public.refresh_cart(p_session uuid) returns jsonb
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
  return jsonb_build_object('reserved_until', private.cart_extend(p_session), 'sold_out', to_jsonb(v_sold_out));
end;
$$;

revoke all on function public.add_to_cart(uuid, uuid, uuid, uuid[], uuid[], integer, text, text[], text),
  public.update_cart_item(uuid, integer), public.remove_cart_item(uuid), public.refresh_cart(uuid) from public, anon;
grant execute on function public.add_to_cart(uuid, uuid, uuid, uuid[], uuid[], integer, text, text[], text),
  public.update_cart_item(uuid, integer), public.remove_cart_item(uuid), public.refresh_cart(uuid) to authenticated;
