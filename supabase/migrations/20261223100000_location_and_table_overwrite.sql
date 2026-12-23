-- Ubicación del local para aceptar directo los pedidos QR, y sobrescribir mesas al crearlas en bloque.

alter table public.locals
  add column latitude double precision check (latitude between -90 and 90),
  add column longitude double precision check (longitude between -180 and 180),
  add constraint locals_location_complete check ((latitude is null) = (longitude is null));
grant update (latitude, longitude) on public.locals to authenticated;

create or replace view public.local_manager_settings_v with (security_barrier = true) as
select id, staff_code, timezone, order_mode, assignment_mode, day_close_time,
  ready_timeout_min, qr_payment_image_path, active, latitude, longitude
from public.locals
where private.has_role(id, array['dueno', 'encargado']) or private.is_sirvo_admin();

-- Mover la ubicación del local cambia quién pide sin confirmación: se audita como los demás ajustes.
create or replace function private.audit_local_settings() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- El QR solo puede apuntar a un objeto de la carpeta de este mismo local.
  if new.qr_payment_image_path is not null
    and left(new.qr_payment_image_path, 37) <> new.id::text || '/' then
    perform private.fail('invalid_state');
  end if;
  perform private.audit(new.id, 'local_settings_update', 'local', new.id,
    jsonb_build_object('order_mode', old.order_mode, 'assignment_mode', old.assignment_mode,
      'day_close_time', old.day_close_time, 'ready_timeout_min', old.ready_timeout_min,
      'qr_payment_image_path', old.qr_payment_image_path, 'latitude', old.latitude, 'longitude', old.longitude),
    jsonb_build_object('order_mode', new.order_mode, 'assignment_mode', new.assignment_mode,
      'day_close_time', new.day_close_time, 'ready_timeout_min', new.ready_timeout_min,
      'qr_payment_image_path', new.qr_payment_image_path, 'latitude', new.latitude, 'longitude', new.longitude),
    null);
  return new;
end;
$$;
drop trigger audit_local_settings on public.locals;
create trigger audit_local_settings before update on public.locals
  for each row when (
    (old.order_mode, old.assignment_mode, old.day_close_time, old.ready_timeout_min, old.qr_payment_image_path,
      old.latitude, old.longitude)
    is distinct from
    (new.order_mode, new.assignment_mode, new.day_close_time, new.ready_timeout_min, new.qr_payment_image_path,
      new.latitude, new.longitude)
  ) execute function private.audit_local_settings();

-- Solo queda "verificado" sí/no: las coordenadas del comensal no se guardan.
alter table public.session_devices add column location_verified boolean not null default false;

-- El celular está en el local, o el mesero ya le confirmó un pedido en esta visita.
create function private.device_trusted(p_session uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.session_devices d
      where d.session_id = p_session and d.device_uid = (select auth.uid()) and d.location_verified)
    or exists (select 1 from public.orders o
      where o.session_id = p_session and o.device_uid = (select auth.uid()) and o.status = 'sent');
$$;
revoke all on function private.device_trusted(uuid) from public, anon, authenticated;

-- Compara la ubicación del celular con la del local. Lejos o sin permiso no bloquea: el mesero confirma el pedido.
-- shortcut: el celular puede falsear su GPS; frena bromas con una foto del QR, no a alguien con herramientas.
create function public.verify_location(p_session uuid, p_lat double precision, p_lng double precision, p_accuracy double precision)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_local public.locals;
  v_meters double precision;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  if not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;
  select l.* into v_local from public.table_sessions s join public.locals l on l.id = s.local_id
  where s.id = p_session and s.status = 'open';
  if not found then perform private.fail('forbidden'); end if;
  if v_local.latitude is null or p_lat is null or p_lng is null or p_accuracy is null
    or p_lat not between -90 and 90 or p_lng not between -180 and 180 then perform private.fail('invalid_state'); end if;

  v_meters := 2 * 6371000 * asin(sqrt(least(1, power(sin(radians(p_lat - v_local.latitude) / 2), 2)
    + cos(radians(v_local.latitude)) * cos(radians(p_lat)) * power(sin(radians(p_lng - v_local.longitude) / 2), 2))));
  -- 150 m más el margen de error que declara el celular (bajo techo el GPS falla), con tope de 100 m.
  if v_meters > 150 + least(greatest(p_accuracy, 0), 100) then return false; end if;
  update public.session_devices set location_verified = true where session_id = p_session and device_uid = auth.uid();
  return true;
end;
$$;
revoke all on function public.verify_location(uuid, double precision, double precision, double precision) from public, anon;
grant execute on function public.verify_location(uuid, double precision, double precision, double precision) to authenticated;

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
    'needs_first_confirmation', not v_session.first_order_confirmed,
    -- El menú ofrece compartir la ubicación solo si así el pedido entra directo.
    'location_check', v_local.latitude is not null and v_local.order_mode <> 'aprobacion'
      and v_session.opened_via <> 'nfc' and not private.device_trusted(v_session.id));
end;
$$;

-- p_overwrite: las mesas que ya existen pasan a la zona elegida y quedan activas. Conservan su QR, NFC e historial.
drop function public.tables_bulk_create(uuid, uuid, integer, integer);
create function public.tables_bulk_create(p_local uuid, p_zone uuid, p_from integer, p_to integer, p_overwrite boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_created integer[];
  v_existing integer[];
begin
  if not private.can_manage_writable_local(p_local) then perform private.fail('forbidden'); end if;
  if p_from is null or p_to is null or p_from < 1 or p_to < p_from or p_to - p_from >= 500 then
    perform private.fail('invalid_state');
  end if;
  if p_zone is not null and not exists (select 1 from public.zones where id = p_zone and local_id = p_local) then
    perform private.fail('not_found');
  end if;

  with ins as (
    insert into public.tables (local_id, number, zone_id)
    select p_local, n, p_zone from generate_series(p_from, p_to) n
    on conflict do nothing
    returning number
  )
  select coalesce(array_agg(number order by number), '{}') into v_created from ins;
  v_existing := array(select n from generate_series(p_from, p_to) n where n <> all (v_created) order by n);

  if cardinality(v_created) > 0 then
    perform private.audit(p_local, 'create_tables', 'table', null, null,
      jsonb_build_object('created', to_jsonb(v_created), 'zone_id', p_zone), null);
  end if;
  if p_overwrite and cardinality(v_existing) > 0 then
    update public.tables set zone_id = p_zone, active = true where local_id = p_local and number = any (v_existing);
    perform private.audit(p_local, 'overwrite_tables', 'table', null, null,
      jsonb_build_object('updated', to_jsonb(v_existing), 'zone_id', p_zone), null);
    return jsonb_build_object('created', to_jsonb(v_created), 'updated', to_jsonb(v_existing), 'skipped', '[]'::jsonb);
  end if;
  return jsonb_build_object('created', to_jsonb(v_created), 'updated', '[]'::jsonb, 'skipped', to_jsonb(v_existing));
end;
$$;
revoke all on function public.tables_bulk_create(uuid, uuid, integer, integer, boolean) from public, anon;
grant execute on function public.tables_bulk_create(uuid, uuid, integer, integer, boolean) to authenticated;
